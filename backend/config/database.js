import mongoose from "mongoose";
import tls from "node:tls";

const MONGODB_URI =
  process.env.MONGODB_URI ||
  "mongodb://127.0.0.1:27017/campusNotes";

// --- TEMPORARY DIAGNOSTIC: remove after Render TLS issue is resolved ---
// Tests a raw TLS handshake to one Atlas shard node, independent of Mongoose,
// to isolate whether the failure is at the TLS/network layer or the driver layer.
const ATLAS_DIAGNOSTIC_HOST = "ac-wmd8dp1-shard-00-00.n9ceq3m.mongodb.net";

const testMongoTls = () =>
  new Promise((resolve) => {
    const socket = tls.connect({
      host: ATLAS_DIAGNOSTIC_HOST,
      port: 27017,
      servername: ATLAS_DIAGNOSTIC_HOST,
      minVersion: "TLSv1.2"
    });

    socket.setTimeout(10000);

    socket.on("secureConnect", () => {
      console.log("MongoDB TLS diagnostic: SUCCESS", {
        protocol: socket.getProtocol(),
        cipher: socket.getCipher()?.name
      });
      socket.end();
      resolve();
    });

    socket.on("error", (error) => {
      console.error("MongoDB TLS diagnostic: FAILED -", error.message);
      resolve();
    });

    socket.on("timeout", () => {
      console.error("MongoDB TLS diagnostic: TIMEOUT");
      socket.destroy();
      resolve();
    });
  });
// --- END TEMPORARY DIAGNOSTIC ---

const connectDatabase = async () => {
  await testMongoTls();

  await mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 3000
  });

  console.log("MongoDB Connected");
};

export { connectDatabase };