import type { Types } from "mongoose";

export interface IRecyclingCenter {
  name: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  description: string;
  acceptedCategories: Types.ObjectId[];
  isActive: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  revision: number;
}