import mongoose from "mongoose";
import tls from "node:tls";

const MONGODB_URI =
  process.env.MONGODB_URI ||
  "mongodb://127.0.0.1:27017/campusNotes";

const ATLAS_DIAGNOSTIC_HOST = "ac-wmd8dp1-shard-00-00.n9ceq3m.mongodb.net";

const diagnosticState = {
  tls: "not run yet",
  mongoose: "not run yet"
};

const getDiagnosticState = () => diagnosticState;

const testMongoTls = () =>
  new Promise((resolve) => {
    const socket = tls.connect({
      host: ATLAS_DIAGNOSTIC_HOST,
      port: 27017,
      servername: ATLAS_DIAGNOSTIC_HOST,
      minVersion: "TLSv1.2",
      family: 4 // force IPv4 — test for broken IPv6 path on Render
    });

    socket.setTimeout(10000);

    socket.on("secureConnect", () => {
      diagnosticState.tls = `SUCCESS: ${socket.getProtocol()} ${socket.getCipher()?.name}`;
      socket.end();
      resolve();
    });

    socket.on("error", (error) => {
      diagnosticState.tls = `FAILED: ${error.message}`;
      resolve();
    });

    socket.on("timeout", () => {
      diagnosticState.tls = "TIMEOUT";
      socket.destroy();
      resolve();
    });
  });

const connectDatabase = async () => {
  await testMongoTls();

  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 3000,
      family: 4 // force IPv4 for the real connection too
    });
    diagnosticState.mongoose = "SUCCESS";
    console.log("MongoDB Connected");
  } catch (error) {
    diagnosticState.mongoose = `FAILED: ${error.message}`;
    throw error;
  }
};

export { connectDatabase, getDiagnosticState };