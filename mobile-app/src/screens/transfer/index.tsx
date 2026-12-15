import React from "react";
import {
  View,
  Text,
  StyleSheet,
} from "react-native";

// The previous version listed made-up drivers ("Driver Smith"), a made-up truck
// ("Cascadio", S.No 1253566, driver "Morgan") and showed "Transfer Successful"
// with an invented transfer ID without contacting the server. The backend has no
// driver-side vehicle transfer endpoint, so the screen now says so plainly.
const TransferScreen = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Transfer Vehicle</Text>
      <View style={styles.whiteRow}>
        <Text style={styles.rowValue}>
          Vehicle transfer isn't available in the app yet.
        </Text>
      </View>
      <Text style={styles.commentLabel}>
        To hand a truck over to another driver, contact your dispatcher. They can reassign the truck from the office portal.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: "#f5f5f5",
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 8,
    color: "#333",
  },
  subTitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 20,
  },
  boldText: {
    fontWeight: "700",
    color: "#333",
  },
  grayRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#E6E6E6",
    padding: 16,
    marginBottom: 12,
    borderRadius: 6,
  },
  whiteRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "white",
    padding: 16,
    marginBottom: 12,
    borderRadius: 6,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  transferRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "white",
    padding: 16,
    marginBottom: 12,
    borderRadius: 6,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  rowLabel: {
    fontSize: 14,
    color: "#555",
    fontWeight: "500",
  },
  rowValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
  },
  transferLabel: {
    fontSize: 14,
    color: "#555",
    fontWeight: "500",
  },
  transferButton: {
    padding: 4,
  },
  transferIcon: {
    fontSize: 18,
    color: "#2196F3",
  },
  commentLabel: {
    fontSize: 14,
    color: "#555",
    marginBottom: 8,
    marginTop: 8,
    fontWeight: "500",
  },
  commentBox: {
    height: 100,
    backgroundColor: "#E6E6E6",
    borderRadius: 6,
    padding: 12,
    fontSize: 14,
    color: "#333",
    marginBottom: 24,
  },
  transferBtn: {
    backgroundColor: "#906AD1",
    padding: 16,
    borderRadius: 6,
    alignItems: "center",
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  disabledBtn: {
    backgroundColor: "#ccc",
    elevation: 0,
    shadowOpacity: 0,
  },
  transferBtnText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16,
  },
  
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 15,
    width: '90%',
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  closeBtn: {
    padding: 4,
  },
  closeBtnText: {
    fontSize: 18,
    color: '#666',
  },
  driverItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  unavailableDriver: {
    opacity: 0.6,
  },
  driverInfo: {
    flex: 1,
  },
  driverName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  driverDetails: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '500',
  },
});

export default TransferScreen;