import {
  authClient,
  authDb,
} from "../config/authDb.js";

// =====================================
// Authentication Collections
// =====================================

const AUTH_COLLECTIONS = [
  "user",
  "session",
  "account",
  "verification",
  "jwks",
] as const;

// =====================================
// Inspect Authentication Indexes
// =====================================

const checkAuthIndexes = async (): Promise<void> => {
  try {
    await authClient.connect();

    console.log(
      "\nInspecting EcoLoop authentication indexes...\n"
    );

    const existingCollections = await authDb
      .listCollections(
        {},
        {
          nameOnly: true,
        }
      )
      .toArray();

    const collectionNames = new Set(
      existingCollections.map(
        (collection) => collection.name
      )
    );

    let inspectedCollections = 0;

    let totalIndexes = 0;

    for (const collectionName of AUTH_COLLECTIONS) {
      console.log(
        `\nCollection: ${collectionName}`
      );

      if (!collectionNames.has(collectionName)) {
        console.log(
          "[INFO] Collection does not exist"
        );

        continue;
      }

      const indexes = await authDb
        .collection(collectionName)
        .listIndexes()
        .toArray();

      inspectedCollections++;

      totalIndexes += indexes.length;

      console.table(
        indexes.map((index) => ({
          name: index.name,

          fields: JSON.stringify(index.key),

          unique:
            index.name === "_id_" ||
            index.unique === true,

          sparse: index.sparse === true,

          ttlSeconds:
            index.expireAfterSeconds ?? null,

          partialFilter:
            index.partialFilterExpression
              ? JSON.stringify(
                  index.partialFilterExpression
                )
              : null,

          collation: index.collation
            ? JSON.stringify(index.collation)
            : null,
        }))
      );

      console.log(
        `Total indexes: ${indexes.length}`
      );
    }

    // =====================================
    // Inspection Summary
    // =====================================

    console.log(
      "\n====================================="
    );

    console.log(
      `Collections inspected: ${inspectedCollections}`
    );

    console.log(
      `Total indexes found: ${totalIndexes}`
    );

    console.log(
      "Authentication index inspection completed"
    );

    console.log(
      "No database changes were performed"
    );

    console.log(
      "====================================="
    );
  } catch {
    console.error(
      "[FAIL] Authentication index inspection failed"
    );

    process.exitCode = 1;
  } finally {
    await authClient.close();

    console.log(
      "Authentication database connection closed"
    );
  }
};

void checkAuthIndexes();