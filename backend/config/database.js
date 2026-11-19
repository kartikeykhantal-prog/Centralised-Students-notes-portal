
import mongoose from "mongoose";
import tls from "node:tls";

const MONGODB_URI =
  process.env.MONGODB_URI ||
  "mongodb://127.0.0.1:27017/campusNotes";

const ATLAS_DIAGNOSTIC_HOSTS = [
  "ac-wmd8dp1-shard-00-00.n9ceq3m.mongodb.net",
  "ac-wmd8dp1-shard-00-01.n9ceq3m.mongodb.net",
  "ac-wmd8dp1-shard-00-02.n9ceq3m.mongodb.net",
];

const diagnosticState = {
  tls: {},
  mongoose: "not run yet",
};

const getDiagnosticState = () => diagnosticState;

const testMongoTls = (host) =>
  new Promise((resolve) => {
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const socket = tls.connect({
      host,
      port: 27017,
      servername: host,
      minVersion: "TLSv1.2",
      family: 4,
    });

    socket.setTimeout(10000);

    socket.on("secureConnect", () => {
      const result =
        `SUCCESS: ${socket.getProtocol()} ` +
        `${socket.getCipher()?.name}`;

      socket.end();
      finish(result);
    });

    socket.on("error", (error) => {
      finish(`FAILED: ${error.message}`);
    });

    socket.on("timeout", () => {
      socket.destroy();
      finish("TIMEOUT");
    });
  });

const connectDatabase = async () => {
  for (const host of ATLAS_DIAGNOSTIC_HOSTS) {
    diagnosticState.tls[host] = await testMongoTls(host);
    console.log(
      "MongoDB TLS diagnostic:",
      host,
      diagnosticState.tls[host]
    );
  }

  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      family: 4,
    });

    diagnosticState.mongoose = "SUCCESS";
    console.log("MongoDB Connected");
  } catch (error) {
    diagnosticState.mongoose = `FAILED: ${error.message}`;
    throw error;
  }
};

export { connectDatabase, getDiagnosticState };
