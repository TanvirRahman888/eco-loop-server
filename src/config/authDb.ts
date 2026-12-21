import { MongoClient } from "mongodb";

import config from "./env.js";

const authClient = new MongoClient(
  config.mongodbUri
);

const authDb = authClient.db(
  config.dbName
);

export { authClient, authDb };