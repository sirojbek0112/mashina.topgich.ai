export type Language = 'uz' | 'ru' | 'en';

export type UserRole = 'user' | 'admin' | 'super_admin';

export type ListingStatus = 'approved' | 'pending' | 'flagged';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isSuspended?: boolean;
  phone: string;
  region: string;
  avatarUrl: string;
  createdAt: string;
}

export interface PlatformSettings {
  requireListingApproval: boolean;
  allowNewRegistrations: boolean;
  aiEnabled: boolean;
}

export interface AuditLogEntry {
  id: number;
  actorId: number | null;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface CarListing {
  id: number;
  sellerId: number;
  sellerName: string;
  sellerPhone: string;
  sellerAvatarUrl: string;
  sellerRegion: string;
  brand: string;
  model: string;
  year: number;
  priceUsd: number;
  mileageKm: number;
  bodyType: string;
  fuelType: string;
  transmission: string;
  color: string;
  engine: string;
  horsepower: number;
  region: string;
  description: string;
  images: string[];
  status: ListingStatus;
  isDemo: boolean;
  viewsCount: number;
  isFavorite?: boolean;
  createdAt: string;
}

export interface PriceComparisonStats {
  minPrice: number;
  avgPrice: number;
  maxPrice: number;
  sampleSize: number;
  aiEstimatedPrice: number;
  aiPriceNote: string;
  comparableCars: CarListing[];
}

export interface AiRecognitionResult {
  mode: 'live_ai' | 'demo';
  modeReason?: string;
  brand: string;
  model: string;
  estimatedYear: number;
  yearRange: string;
  bodyType: string;
  fuelType: string;
  color: string;
  confidence: number;
  exteriorAnalysis: string;
  similarModels: string[];
  estimatedMarketPriceUsd: number;
  matchedListings: CarListing[];
  priceComparison: PriceComparisonStats;
}

export interface SavedSearch {
  id: number;
  userId: number;
  label: string;
  filters: CarFilters;
  createdAt: string;
}

export interface CarFilters {
  q?: string;
  brand?: string;
  model?: string;
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  maxMileage?: number;
  bodyType?: string;
  fuelType?: string;
  transmission?: string;
  region?: string;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'mileage_asc';
  includeDemo?: boolean;
}

export interface ChatMessage {
  id: number;
  conversationId: number;
  senderId: number;
  senderName: string;
  content: string;
  sharedCarId: number | null;
  sharedCar?: {
    id: number;
    brand: string;
    model: string;
    year: number;
    priceUsd: number;
    image: string;
    region: string;
  } | null;
  isRead: boolean;
  createdAt: string;
}

export interface ChatPerson {
  id: number;
  name: string;
  phone: string;
  region: string;
  avatarUrl: string;
  role: UserRole;
  email: string;
  listingsCount: number;
  isFavorite: boolean;
  createdAt: string;
}

export interface Conversation {
  id: number;
  carId: number | null;
  carTitle: string | null;
  carImage: string | null;
  carPriceUsd: number | null;
  otherUser: {
    id: number;
    name: string;
    phone: string;
    region: string;
    avatarUrl: string;
    isFavorite?: boolean;
  };
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
  updatedAt: string;
}

export interface AdminStats {
  totalUsers: number;
  totalListings: number;
  approvedListings: number;
  pendingListings: number;
  flaggedListings: number;
  demoListings: number;
  realListings: number;
  totalAiScans: number;
  liveAiScans: number;
  demoAiScans: number;
  totalConversations: number;
}
