import type {
  ClientSession,
  Types,
} from "mongoose";

import RecyclingCenter from "../models/RecyclingCenter.js";

// =====================================
// Recycling Center Transaction Lock
// =====================================

interface ILockRecyclingCenterOptions {
  activeOnly?: boolean;
}

// =====================================
// Acquire Recycling Center Write Lock
// =====================================

export const lockRecyclingCenter = async (
  centerId: string | Types.ObjectId,

  session: ClientSession,

  options: ILockRecyclingCenterOptions = {},
) => {
  const filter = {
    _id: centerId,

    ...(options.activeOnly
      ? { isActive: true }
      : {}),
  };

  // Increment an internal revision to
  // guarantee a document modification.
  //
  // The revision update participates
  // in the caller's transaction.

  return RecyclingCenter.findOneAndUpdate(
    filter,

    {
      $inc: {
        revision: 1,
      },
    },

    {
      returnDocument: "after",

      runValidators: true,

      timestamps: false,

      session,
    },
  )
    .lean()
    .exec();
};