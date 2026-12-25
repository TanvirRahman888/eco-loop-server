import type { Types } from "mongoose";

import type {
  IWasteItem,
} from "./collectionRequest.interface.js";

// =====================================
// Recycling Waste Item Input
// =====================================

export interface IProcessRecyclingItemInput {
  itemId: string;

  recyclableWeight: number;

  nonRecyclableWeight: number;

  recyclingCenterId?: string | null;

  notes?: string;
}

// =====================================
// Process Collection Request Input
// =====================================

export interface IProcessRecyclingInput {
  items: IProcessRecyclingItemInput[];
}

// =====================================
// Recycling Center Snapshot
// =====================================

export interface IRecyclingCenterSnapshot {
  _id: Types.ObjectId;

  name: string;

  acceptedCategories: Types.ObjectId[];

  isActive: boolean;
}

// =====================================
// Processed Waste Item
// =====================================

export type IProcessedWasteItem =
  Omit<IWasteItem, "_id"> & {
    _id: Types.ObjectId;
  };

// =====================================
// Complete Collection Request Input
// =====================================

export interface ICompleteCollectionRequestInput {
  notes?: string;
}