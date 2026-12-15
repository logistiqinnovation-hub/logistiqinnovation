import Order from "../../models/orderModel.js";
import { Vehicle } from "../../models/driver/vehicleModel.js";
import Trip from "../../models/tripModel.js";
import { getUserCompanyId } from "../../utils/companyFilter.js";

// Date range for orderDate. A date-only endDate (YYYY-MM-DD) includes that whole day.
const buildDateRange = (startDate, endDate) => {
  if (!startDate && !endDate) return null;
  const range = {};
  if (startDate) {
    const start = new Date(startDate);
    if (!isNaN(start)) range.$gte = start;
  }
  if (endDate) {
    const end = new Date(endDate);
    if (!isNaN(end)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(endDate))) end.setUTCHours(23, 59, 59, 999);
      range.$lte = end;
    }
  }
  return Object.keys(range).length ? range : null;
};

/**
 * Get Revenue Per Mile analytics for all vehicles
 * Groups orders by truck/vehicle and calculates:
 * - Total miles driven
 * - Total revenue generated
 * - Revenue per mile
 */
export const getRevenuePerMile = async (req, res) => {
  try {
    const companyId = getUserCompanyId(req.user);
    const isSuperadmin = req.user?.role === 'superadmin';
    const { startDate, endDate, vehicleId } = req.query;

    if (!isSuperadmin && !companyId) {
      return res.json({
        success: true,
        message: "No company assigned to the current admin.",
        data: {
          vehicleRevenue: [],
          summary: {
            totalRevenue: 0,
            totalMiles: 0,
            averageRevenuePerMile: 0,
            totalVehicles: 0
          },
          monthlyTrend: []
        }
      });
    }

    const companyScope = isSuperadmin ? {} : { company: companyId };
    const orderDateRange = buildDateRange(startDate, endDate);

    // Orders in scope (any truck; the truck may also come from the order's trip)
    const orderFilter = { ...companyScope };
    if (orderDateRange) orderFilter.orderDate = orderDateRange;

    const vehicleFilter = { ...companyScope };
    if (vehicleId) vehicleFilter._id = vehicleId;

    // Every truck of the company is listed (with zeros when it has no orders yet).
    // Before, only trucks referenced by an order's own `truck` field appeared, so
    // the page said "No trucks found" whenever trucks were assigned on trips.
    const [vehicles, orders, trips] = await Promise.all([
      Vehicle.find(vehicleFilter).select('unitNumber plateNumber internalId make model').lean(),
      Order.find(orderFilter).select('truck distance totalAmount orderNumber status').lean(),
      Trip.find({ ...companyScope, truck: { $ne: null }, 'orders.0': { $exists: true } })
        .select('truck orders updatedAt').sort({ updatedAt: 1 }).lean(),
    ]);

    // order id -> truck id from trips (later trips win)
    const tripTruckByOrder = new Map();
    trips.forEach((trip) => {
      (trip.orders || []).forEach((orderId) => {
        if (orderId) tripTruckByOrder.set(orderId.toString(), trip.truck.toString());
      });
    });

    const vehicleMetrics = {};
    vehicles.forEach((truck) => {
      const truckId = truck._id.toString();
      vehicleMetrics[truckId] = {
        vehicleId: truckId,
        unitNumber: truck.unitNumber || truck.internalId || 'N/A',
        plateNumber: truck.plateNumber || 'N/A',
        make: truck.make || '',
        model: truck.model || '',
        totalMiles: 0,
        totalRevenue: 0,
        orderCount: 0
      };
    });

    let ordersWithTrucks = 0;
    orders.forEach((order) => {
      const truckId = order.truck ? order.truck.toString() : tripTruckByOrder.get(order._id.toString());
      if (!truckId || !vehicleMetrics[truckId]) return; // no truck, or truck outside scope/deleted
      ordersWithTrucks += 1;
      // distance is stored in miles on the order
      vehicleMetrics[truckId].totalMiles += Number(order.distance) || 0;
      vehicleMetrics[truckId].totalRevenue += Number(order.totalAmount) || 0;
      vehicleMetrics[truckId].orderCount += 1;
    });

    // Calculate revenue per mile for each vehicle
    const vehicleRevenueData = Object.values(vehicleMetrics).map(vehicle => ({
      ...vehicle,
      revenuePerMile: vehicle.totalMiles > 0 ? vehicle.totalRevenue / vehicle.totalMiles : 0
    }));

    // Sort by revenue per mile (highest first), then revenue
    vehicleRevenueData.sort((a, b) => (b.revenuePerMile - a.revenuePerMile) || (b.totalRevenue - a.totalRevenue));

    // Calculate overall summary
    const totalRevenue = vehicleRevenueData.reduce((sum, v) => sum + v.totalRevenue, 0);
    const totalMiles = vehicleRevenueData.reduce((sum, v) => sum + v.totalMiles, 0);
    const averageRevenuePerMile = totalMiles > 0 ? totalRevenue / totalMiles : 0;

    console.log('📈 Summary:', {
      totalVehicles: vehicleRevenueData.length,
      totalRevenue,
      totalMiles,
      averageRevenuePerMile
    });

    // Calculate monthly trend (last 6 months)
    const monthlyTrend = await calculateMonthlyTrend(orderFilter, isSuperadmin, companyId, tripTruckByOrder);

    res.json({
      success: true,
      message: "Revenue per mile data fetched successfully",
      data: {
        vehicleRevenue: vehicleRevenueData,
        summary: {
          totalRevenue,
          totalMiles,
          averageRevenuePerMile,
          totalVehicles: vehicleRevenueData.length
        },
        monthlyTrend,
        debug: {
          totalOrdersFound: orders.length,
          ordersWithTrucks
        }
      }
    });
  } catch (error) {
    console.error("❌ Error fetching revenue per mile:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching revenue per mile data",
      error: error.message
    });
  }
};

/**
 * Calculate monthly trend for revenue per mile
 */
async function calculateMonthlyTrend(baseFilter, isSuperadmin, companyId, tripTruckByOrder = new Map()) {
  try {
    const monthlyData = [];
    const now = new Date();

    // Get last 6 months
    for (let i = 5; i >= 0; i--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59);

      const monthFilter = {
        orderDate: {
          $gte: monthStart,
          $lte: monthEnd
        }
      };

      if (!isSuperadmin && companyId) {
        monthFilter.company = companyId;
      }

      // Orders with a truck on the order itself or on its trip
      const monthOrders = (await Order.find(monthFilter).select('truck distance totalAmount').lean())
        .filter((order) => order.truck || tripTruckByOrder.has(order._id.toString()));

      let totalRevenue = 0;
      let totalMiles = 0;

      monthOrders.forEach(order => {
        totalRevenue += order.totalAmount || 0;
        totalMiles += order.distance || 0;
      });

      const revenuePerMile = totalMiles > 0 ? totalRevenue / totalMiles : 0;

      monthlyData.push({
        month: monthStart.toLocaleDateString('en-US', { month: 'short' }),
        year: monthStart.getFullYear(),
        revenuePerMile,
        totalRevenue,
        totalMiles,
        orderCount: monthOrders.length
      });
    }

    return monthlyData;
  } catch (error) {
    console.error("Error calculating monthly trend:", error);
    return [];
  }
}

/**
 * Get Revenue Per Mile for a specific vehicle
 */
export const getVehicleRevenuePerMile = async (req, res) => {
  try {
    const { vehicleId } = req.params;
    const companyId = getUserCompanyId(req.user);
    const isSuperadmin = req.user?.role === 'superadmin';
    const { startDate, endDate } = req.query;

    if (!isSuperadmin && !companyId) {
      return res.status(403).json({
        success: false,
        message: "No company assigned to the current admin."
      });
    }

    // Verify vehicle exists and user has access
    const vehicleFilter = { _id: vehicleId };
    if (!isSuperadmin) {
      vehicleFilter.company = companyId;
    }

    const vehicle = await Vehicle.findOne(vehicleFilter).lean();
    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found or access denied"
      });
    }

    // Orders on this truck: set on the order itself, or on the order's trip
    const tripOrderIds = await Trip.distinct('orders', {
      truck: vehicle._id,
      ...(isSuperadmin ? {} : { company: companyId })
    });
    const orderFilter = {
      $or: [{ truck: vehicle._id }, { truck: null, _id: { $in: tripOrderIds } }]
    };

    if (!isSuperadmin) {
      orderFilter.company = companyId;
    }

    // Filter by date range
    const orderDateRange = buildDateRange(startDate, endDate);
    if (orderDateRange) orderFilter.orderDate = orderDateRange;

    // Fetch orders for this vehicle
    const orders = await Order.find(orderFilter).lean();

    let totalMiles = 0;
    let totalRevenue = 0;

    orders.forEach(order => {
      totalMiles += order.distance || 0;
      totalRevenue += order.totalAmount || 0;
    });

    const revenuePerMile = totalMiles > 0 ? totalRevenue / totalMiles : 0;

    res.json({
      success: true,
      message: "Vehicle revenue per mile fetched successfully",
      data: {
        vehicleId: vehicle._id,
        unitNumber: vehicle.unitNumber || vehicle.internalId,
        plateNumber: vehicle.plateNumber,
        make: vehicle.make,
        model: vehicle.model,
        totalMiles,
        totalRevenue,
        revenuePerMile,
        orderCount: orders.length
      }
    });
  } catch (error) {
    console.error("❌ Error fetching vehicle revenue per mile:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching vehicle revenue per mile",
      error: error.message
    });
  }
};

