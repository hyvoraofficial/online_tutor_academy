export interface ClassroomAccessSession {
  provider: string;
  roomId: string;
  roomName: string;
  domain: string;
  jwtToken?: string;
  isHost: boolean;
  displayName: string;
  userEmail?: string;
  meetingPassword?: string | null;
  subject?: string;
  features: {
    screenShare: boolean;
    chat: boolean;
    raiseHand: boolean;
    tileView: boolean;
    recording: boolean;
    muteOthers: boolean;
  };
}

export interface LiveClassVideoProvider {
  readonly name: string;
  createRoom(liveClass: {
    id: string;
    title: string;
    academyId: string;
    meetingRoomId?: string | null;
    meetingPassword?: string | null;
  }): Promise<{ roomId: string; joinUrl?: string; hostUrl?: string }>;

  generateHostAccess(
    liveClass: any,
    user: any,
  ): Promise<ClassroomAccessSession>;

  generateParticipantAccess(
    liveClass: any,
    user: any,
  ): Promise<ClassroomAccessSession>;

  endRoom(roomId: string): Promise<boolean>;
}

export const LIVE_CLASS_VIDEO_PROVIDER = 'LIVE_CLASS_VIDEO_PROVIDER';
