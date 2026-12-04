export interface Category {
  id: string;
  title: string;
  emoji: string;
  description: string;
}

export interface VoteRecord {
  id: string;
  voterName: string;
  voterToken: string;
  choices: Record<string, string>; // categoryId -> collaborator name
  createdAt: string;
}

export interface PublicConfig {
  isOpen: boolean;
  title: string;
  subtitle: string;
  categories: Category[];
  collaborators: string[];
  totalVotes: number;
}

export interface AdminState extends PublicConfig {
  votes: VoteRecord[];
}
