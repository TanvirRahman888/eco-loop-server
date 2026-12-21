export interface IWasteCategory {
  name: string;

  slug: string;

  description: string;

  image: string;

  imagePublicId: string | null;

  examples: string[];

  pricePerKg: number;

  isActive: boolean;

  createdBy: string;

  createdAt: Date;

  updatedAt: Date;
}