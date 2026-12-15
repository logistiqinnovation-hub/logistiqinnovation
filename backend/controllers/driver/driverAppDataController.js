/**
 * Read-only data for the driver mobile app.
 * Every handler is scoped to the signed-in driver (req.user, set by driverAuth)
 * and that driver's company. Nothing here writes to the database.
 */
import mongoose from "mongoose";
import HOSLog from "../../models/driver/hosManagement.js";
import { Vehicle } from "../../models/driver/vehicleModel.js";
import { Trailer } from "../../models/driver/trailerModel.js";
import Order from "../../models/orderModel.js";
import { TrainingCertificate } from "../../models/driver/trainingCertificateModel.js";
import { getUserCompanyId } from "../../utils/companyFilter.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const companyObjectId = (user) => {
  const companyId = getUserCompanyId(user);
  if (!companyId || !mongoose.Types.ObjectId.isValid(companyId)) return null;
  return new mongoose.Types.ObjectId(companyId);
};

/**
 * GET /driver/hos-logs?days=8
 * The driver's own duty-status logs (synced from the ELD provider) for the last N days (1-14, default 8).
 */
export const getMyHosLogs = async (req, res) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 8, 1), 14);
    const since = new Date(Date.now() - days * DAY_MS);
    since.setHours(0, 0, 0, 0);

    const logs = await HOSLog.find({ driverId: req.user._id, date: { $gte: since } })
      .select("date totalDrivingHours totalOnDutyHours totalOffDutyHours violations logs eldMalfunction eldMalfunctionType")
      .sort({ date: 1 })
      .lean();

    res.json({
      success: true,
      data: {
        days,
        since,
        serverTime: new Date(),
        logs: logs.map((log) => ({
          _id: log._id,
          date: log.date,
          totalDrivingHours: log.totalDrivingHours || 0,
          totalOnDutyHours: log.totalOnDutyHours || 0,
          totalOffDutyHours: log.totalOffDutyHours || 0,
          violations: !!log.violations,
          eldMalfunction: !!log.eldMalfunction,
          eldMalfunctionType: log.eldMalfunctionType || "",
          entries: (log.logs || []).map((e) => ({
            status: e.status,
            startTime: e.startTime,
            endTime: e.endTime,
          })),
        })),
      },
    });
  } catch (error) {
    console.error("Error fetching driver HOS logs:", error.message);
    res.status(500).json({ success: false, message: "Failed to load hours of service logs" });
  }
};

/**
 * GET /driver/trip-options
 * Trucks and trailers of the driver's company, and open orders assigned to this driver,
 * for the app's New Trip picker.
 */
export const getTripOptions = async (req, res) => {
  try {
    const company = companyObjectId(req.user);
    if (!company) {
      return res.json({
        success: true,
        message: "No company assigned to this driver.",
        data: { trucks: [], trailers: [], orders: [] },
      });
    }

    const [trucks, trailers, orders] = await Promise.all([
      Vehicle.find({ company })
        .select("unitNumber internalId plateNumber make model type status operationStatus currentLocation.address driver trailer")
        .populate("trailer", "unitNumber internalId plateNumber make type")
        .sort({ unitNumber: 1 })
        .limit(500)
        .lean(),
      Trailer.find({ company })
        .select("unitNumber internalId plateNumber make model type status operationStatus currentLocation.address")
        .sort({ unitNumber: 1 })
        .limit(500)
        .lean(),
      Order.find({
        company,
        $or: [{ driver: req.user._id }, { coDriver: req.user._id }],
        status: { $in: ["planned", "quoted", "in-delivery"] },
      })
        .select("orderNumber status pickupLocation.place deliveryLocation.place pickupDate driverAcceptanceStatus")
        .sort({ pickupDate: 1, createdAt: -1 })
        .limit(200)
        .lean(),
    ]);

    res.json({ success: true, data: { trucks, trailers, orders } });
  } catch (error) {
    console.error("Error fetching driver trip options:", error.message);
    res.status(500).json({ success: false, message: "Failed to load trucks, trailers and orders" });
  }
};

/**
 * GET /driver/training-certificates
 * The driver's own training certificates (metadata only; no file links).
 */
export const getMyTrainingCertificates = async (req, res) => {
  try {
    const company = companyObjectId(req.user);
    const query = { driverId: req.user._id };
    if (company) query.company = company;

    const certificates = await TrainingCertificate.find(query)
      .select("certificateName certificateType issuedDate expiryDate issuingAuthority certificateNumber status ignoreExpiration")
      .sort({ expiryDate: 1, createdAt: -1 })
      .lean();

    // Stored status is only refreshed on save, so recompute it from the expiry date.
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const data = certificates.map((cert) => {
      let status = cert.status || "active";
      if (cert.ignoreExpiration) {
        status = "active";
      } else if (cert.expiryDate) {
        const expiry = new Date(cert.expiryDate);
        expiry.setHours(0, 0, 0, 0);
        const daysLeft = Math.ceil((expiry - today) / DAY_MS);
        status = daysLeft < 0 ? "expired" : daysLeft <= 60 ? "expiring_soon" : "active";
      }
      return { ...cert, status };
    });

    res.json({ success: true, data });
  } catch (error) {
    console.error("Error fetching driver training certificates:", error.message);
    res.status(500).json({ success: false, message: "Failed to load certificates" });
  }
};
