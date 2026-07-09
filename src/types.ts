export type Follower = {
  id: string;
  name: string;
  handle: string;
  color: string;
};

export type ExpensePost = {
  id: string;
  imageDataUrl: string;
  priceVnd: number;
  purchaseDate: string;
  visibleToFollowerIds: string[];
  caption: string;
  location: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
};

export type DraftPost = Omit<ExpensePost, 'id' | 'createdAt' | 'updatedAt'>;

export type ViewMode = 'feed' | 'compose' | 'month' | 'archive';
