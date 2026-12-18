export type SocialNotificationType = 'friend' | 'clan' | 'goal' | 'challenge' | 'post' | 'chat' | 'system';
export type SocialSection = 'search' | 'friends' | 'clans' | 'chat' | 'feed' | 'notifications';
export type SocialContentVisibility = 'public' | 'private';

export interface SocialFriend {
  id: string;
  profileId?: string | undefined;
  name: string;
  handle: string;
  goal: string;
  addedAt: string;
  avatarUrl?: string | undefined;
}

export interface SocialFriendRequest {
  id: string;
  senderProfileId: string;
  senderName: string;
  senderHandle: string;
  senderGoal: string;
  receiverProfileId?: string | undefined;
  receiverName: string;
  receiverHandle: string;
  receiverGoal: string;
  status: 'pending' | 'accepted' | 'rejected' | 'canceled';
  createdAt: string;
  respondedAt?: string | undefined;
}

export interface SocialClanGoal {
  id: string;
  title: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  dueDate: string;
  completed: boolean;
  pointsAwarded?: number | undefined;
  pointsPenalty?: number | undefined;
  scoredAt?: string | undefined;
  penalizedAt?: string | undefined;
  createdBy?: 'user' | 'personal' | undefined;
  requestText?: string | undefined;
  goalType?: 'manual' | 'personal' | 'auto_daily' | 'auto_weekly' | undefined;
  autoTemplateId?: string | undefined;
  autoPeriodKey?: string | undefined;
}

export interface SocialClanChallenge {
  id: string;
  title: string;
  description: string;
  points: number;
  dueDate: string;
  completed: boolean;
}

export interface SocialClanAutoGoalTemplate {
  id: string;
  title: string;
  targetValue: number;
  unit: string;
  frequency: 'daily' | 'weekly';
  enabled: boolean;
  createdAt: string;
  updatedAt?: string | undefined;
}

export interface SocialClan {
  id: string;
  name: string;
  description: string;
  memberIds: string[];
  adminProfileId?: string | undefined;
  adminHandle?: string | undefined;
  adminName?: string | undefined;
  adminFriendId?: string | undefined;
  adminDefinedAt?: string | undefined;
  createdAt: string;
  goals: SocialClanGoal[];
  challenges: SocialClanChallenge[];
  autoGoalTemplates?: SocialClanAutoGoalTemplate[] | undefined;
  memberPoints?: Record<string, number> | undefined;
  scoreUpdatedAt?: string | undefined;
}

export interface SocialFeedPost {
  id: string;
  authorProfileId?: string | undefined;
  authorName: string;
  authorHandle: string;
  caption: string;
  imageDataUrl: string;
  createdAt: string;
  visibility?: SocialContentVisibility | undefined;
  likes: number;
  likedByHandles: string[];
  sharedCount: number;
  comments: SocialPostComment[];
}

export interface SocialStory {
  id: string;
  authorProfileId?: string | undefined;
  authorName: string;
  authorHandle: string;
  caption: string;
  imageDataUrl: string;
  createdAt: string;
  expiresAt: string;
  visibility?: SocialContentVisibility | undefined;
  likes: number;
  likedByHandles: string[];
  sharedCount: number;
}

export interface SocialPostComment {
  id: string;
  authorName: string;
  authorHandle: string;
  text: string;
  createdAt: string;
  likes: number;
  likedByHandles: string[];
  parentCommentId?: string | undefined;
}

export interface SocialNotification {
  id: string;
  type: SocialNotificationType;
  title: string;
  description: string;
  createdAt: string;
  read: boolean;
  target?: SocialNotificationTarget | undefined;
}

export interface SocialNotificationTarget {
  section?: SocialSection | undefined;
  path?: string | undefined;
  friendId?: string | undefined;
  friendHandle?: string | undefined;
  messageId?: string | undefined;
  postId?: string | undefined;
  storyId?: string | undefined;
}

export interface SocialChatMessage {
  id: string;
  friendId: string;
  sender: 'me' | 'friend';
  text: string;
  createdAt: string;
  postId?: string | undefined;
  storyId?: string | undefined;
  attachmentName?: string | undefined;
  attachmentType?: string | undefined;
  attachmentDataUrl?: string | undefined;
  externalEventId?: string | undefined;
}

export interface SocialGlobalChatEvent {
  id: string;
  senderProfileId: string;
  senderName: string;
  senderHandle: string;
  receiverHandle: string;
  text: string;
  createdAt: string;
  postId?: string | undefined;
  storyId?: string | undefined;
  attachmentName?: string | undefined;
  attachmentType?: string | undefined;
  attachmentDataUrl?: string | undefined;
}

export interface SocialState {
  friends: SocialFriend[];
  clans: SocialClan[];
  posts: SocialFeedPost[];
  chatMessages: SocialChatMessage[];
  notifications: SocialNotification[];
}
