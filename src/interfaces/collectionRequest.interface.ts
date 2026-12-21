import type { Types } from "mongoose";

import type {
  RequestStatus,
  PaymentStatus,
  ProcessingStatus,
} from "../constants/statuses.js";

import type {
  PickupTimeSlot,
} from "../constants/timeSlots.js";

// Customer information snapshot
export interface ICustomerSnapshot {
  name: string;
  email: string;
  phone: string;
}

// Operator information snapshot
export interface IOperatorSnapshot {
  name: string;
  email: string;
  phone: string;
}

// Recycling information for each waste item
export interface IRecyclingInformation {
  recyclableWeight: number;
  nonRecyclableWeight: number;

  recyclingCenterId: Types.ObjectId | null;
  recyclingCenterName: string;

  notes: string;
  status: ProcessingStatus;
  processedAt: Date | null;
}

// Individual waste item
export interface IWasteItem {
  _id?: Types.ObjectId;

  categoryId: Types.ObjectId;
  categoryName: string;
  categoryImage: string;

  pricePerKg: number;

  estimatedWeight: number;
  actualWeight: number | null;

  description: string;
  wasteImage: string;

  estimatedFee: number;
  finalFee: number | null;

  recycling: IRecyclingInformation;
}

// Customer pickup preferences
export interface IPickupInformation {
  address: string;

  areaId: Types.ObjectId;
  areaName: string;
  city: string;

  preferredDate: Date;
  preferredTimeSlot: PickupTimeSlot;

  instructions: string;
}

// Operator-confirmed pickup schedule
export interface IScheduleInformation {
  confirmedDate: Date | null;
  confirmedTimeSlot: PickupTimeSlot | null;
  scheduledAt: Date | null;
}

// Actual collection information
export interface ICollectionInformation {
  collectedAt: Date | null;
  proofImage: string;
  notes: string;
}

// Request pricing information
export interface IPricingInformation {
  currency: string;

  totalEstimatedWeight: number;
  totalActualWeight: number | null;

  estimatedFee: number;
  finalFee: number | null;
}

// Request status history
export interface IStatusHistory {
  status: RequestStatus;
  changedBy: string | null;
  note: string;
  changedAt: Date;
}

// Main collection request interface
export interface ICollectionRequest {
  requestNumber: string;

  customerId: string;
  customer: ICustomerSnapshot;

  operatorId: string | null;
  operator: IOperatorSnapshot;

  items: IWasteItem[];

  pickup: IPickupInformation;
  schedule: IScheduleInformation;
  collectionDetails: ICollectionInformation;
  pricing: IPricingInformation;

  status: RequestStatus;
  paymentStatus: PaymentStatus;
  processingStatus: ProcessingStatus;

  approvedBy: string | null;
  approvedAt: Date | null;

  assignedBy: string | null;
  assignedAt: Date | null;

  rejectionReason: string;
  rejectedBy: string | null;
  rejectedAt: Date | null;

  cancellationReason: string;
  cancelledBy: string | null;
  cancelledAt: Date | null;

  completedAt: Date | null;

  statusHistory: IStatusHistory[];

  createdAt: Date;
  updatedAt: Date;
}