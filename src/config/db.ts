import mongoose from "mongoose";
import config from "./env.js";

const connectDB = async (): Promise<typeof mongoose> => {
  const connection = await mongoose.connect(
    config.mongodbUri,
    {
      dbName: config.dbName,
      serverSelectionTimeoutMS: 10000,
    }
  );

  console.log("MongoDB connected successfully");

  console.log(
    `Database: ${connection.connection.name}`
  );

  return connection;
};

export const getDatabase = () => {
  const { readyState, db } = mongoose.connection;

  if (readyState !== 1 || !db) {
    throw new Error("MongoDB is not connected");
  }

  return db;
};

export const getMongoClient = () => {
  if (mongoose.connection.readyState !== 1) {
    throw new Error("MongoDB is not connected");
  }

  return mongoose.connection.getClient();
};

export default connectDB;