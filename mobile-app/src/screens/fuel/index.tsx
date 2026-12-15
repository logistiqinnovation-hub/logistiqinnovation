import React from "react";
import {
  View,
  Text,
  StyleSheet,
} from "react-native";

// The previous version drew a fixed fuel gauge, showed "60 LTR" at "105 MB Winnipeg"
// for every driver, and its Submit button did nothing. There is no driver fuel
// endpoint yet, so the screen now says so instead of showing invented numbers.
export default function FuelUpdateScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Fuel</Text>
        <Text style={styles.subText}>
          Fuel level and fuel updates aren't available in the app yet. Report fuel purchases to your dispatcher or through your usual fuel card process.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: "#f5f5f5",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  sectionTitle: {
    textAlign: "center",
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 20,
    color: "#333",
  },
  gaugeWrapper: {
    alignItems: "center",
    position: "relative",
  },
  gaugeLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: 140,
    position: "absolute",
    bottom: 10,
    paddingHorizontal: 10,
  },
  eLabel: {
    color: "#ff0000",
    fontWeight: "700",
    fontSize: 16,
  },
  fLabel: {
    color: "#4CAF50",
    fontWeight: "700",
    fontSize: 16,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    fontSize: 16,
    fontWeight: "500",
    color: "#333",
  },
  value: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
  subText: {
    marginTop: 8,
    fontSize: 14,
    color: "#666",
  },
  updateLinkContainer: {
    alignItems: "center",
    marginBottom: 16,
  },
  updateLink: {
    color: "#4CAF50",
    fontWeight: "600",
    fontSize: 16,
  },
  updateHint: {
    color: "#666",
    fontWeight: "400",
    fontSize: 14,
  },
  form: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 20,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#333",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: "#f9f9f9",
  },
  submitButton: {
    backgroundColor: "#9C27B0",
    padding: 16,
    borderRadius: 25,
    alignItems: "center",
    marginTop: 8,
  },
  submitText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16,
  },
});