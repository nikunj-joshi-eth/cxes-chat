export type ClientMsg =
  | { type: "hello"; token: string }
  | { type: "join"; roomId: string }
  | { type: "leave"; roomId: string }
  | { type: "message"; roomId: string; body: string }
  | { type: "typing"; roomId: string; on: boolean };

export type ServerMsg =
  | { type: "ready"; userId: string; username: string }
  | { type: "error"; error: string }
  | {
      type: "history";
      roomId: string;
      messages: WireMessage[];
    }
  | { type: "message"; message: WireMessage }
  | { type: "presence"; online: string[] }
  | { type: "typing"; roomId: string; username: string; on: boolean };

export interface WireMessage {
  id: number;
  roomId: string;
  userId: string;
  username: string;
  body: string;
  createdAt: number;
}
