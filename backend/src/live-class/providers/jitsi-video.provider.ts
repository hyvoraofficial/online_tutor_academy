import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import {
  LiveClassVideoProvider,
  ClassroomAccessSession,
} from './live-class-video-provider.interface';

@Injectable()
export class JitsiVideoProvider implements LiveClassVideoProvider {
  readonly name = 'jitsi';
  private readonly logger = new Logger(JitsiVideoProvider.name);

  private getDomain(): string {
    return process.env.JITSI_DOMAIN?.trim() || 'meet.jit.si';
  }

  private getAppId(): string | undefined {
    return process.env.JITSI_APP_ID?.trim();
  }

  private getAppSecret(): string | undefined {
    return process.env.JITSI_APP_SECRET?.trim();
  }

  /**
   * Generates a deterministic, unique, sanitized room identifier.
   */
  private generateRoomName(academyId: string, classId: string): string {
    const cleanAcademy = academyId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8);
    const cleanClass = classId.replace(/[^a-zA-Z0-9]/g, '');
    return `ScholarB_${cleanAcademy}_${cleanClass}`;
  }

  /**
   * Generates an HMAC-SHA256 signed JWT for JaaS / authenticated Jitsi self-hosted deployments
   * if JITSI_APP_SECRET and JITSI_APP_ID are provided.
   */
  private generateJwt(
    roomName: string,
    user: any,
    isHost: boolean,
  ): string | undefined {
    const appId = this.getAppId();
    const appSecret = this.getAppSecret();

    if (!appId || !appSecret) {
      return undefined; // Open Jitsi deployment mode
    }

    try {
      const header = {
        alg: 'HS256',
        typ: 'JWT',
      };

      const now = Math.floor(Date.now() / 1000);
      const payload = {
        aud: 'jitsi',
        iss: appId,
        sub: appId,
        room: roomName,
        exp: now + 4 * 3600, // 4 hours validity
        nbf: now - 10,
        context: {
          user: {
            id: user.id || user.userId,
            name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'User',
            email: user.email || '',
            avatar: '',
            moderator: isHost,
          },
          features: {
            recording: isHost,
            livestreaming: false,
            'screen-sharing': true,
          },
        },
      };

      const base64UrlEncode = (obj: any) =>
        Buffer.from(JSON.stringify(obj))
          .toString('base64')
          .replace(/=/g, '')
          .replace(/\+/g, '-')
          .replace(/\//g, '_');

      const encodedHeader = base64UrlEncode(header);
      const encodedPayload = base64UrlEncode(payload);
      const signatureInput = `${encodedHeader}.${encodedPayload}`;

      const signature = crypto
        .createHmac('sha256', appSecret)
        .update(signatureInput)
        .digest('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');

      return `${signatureInput}.${signature}`;
    } catch (err: any) {
      this.logger.error(`Error generating Jitsi JWT: ${err.message}`);
      return undefined;
    }
  }

  async createRoom(liveClass: {
    id: string;
    title: string;
    academyId: string;
    meetingRoomId?: string | null;
    meetingPassword?: string | null;
  }): Promise<{ roomId: string; joinUrl?: string; hostUrl?: string }> {
    const roomId =
      liveClass.meetingRoomId?.trim() ||
      this.generateRoomName(liveClass.academyId, liveClass.id);
    const domain = this.getDomain();

    const joinUrl = `https://${domain}/${roomId}`;
    return {
      roomId,
      joinUrl,
      hostUrl: joinUrl,
    };
  }

  async generateHostAccess(
    liveClass: any,
    user: any,
  ): Promise<ClassroomAccessSession> {
    const domain = this.getDomain();
    const roomId =
      liveClass.meetingRoomId?.trim() ||
      this.generateRoomName(liveClass.academyId, liveClass.id);

    const displayName =
      `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
      user.email ||
      'Instructor';

    const jwtToken = this.generateJwt(roomId, user, true);

    return {
      provider: this.name,
      roomId,
      roomName: roomId,
      domain,
      jwtToken,
      isHost: true,
      displayName: `${displayName} (Host)`,
      userEmail: user.email,
      meetingPassword: liveClass.meetingPassword || null,
      subject: liveClass.title,
      features: {
        screenShare: true,
        chat: true,
        raiseHand: true,
        tileView: true,
        recording: false,
        muteOthers: true,
      },
    };
  }

  async generateParticipantAccess(
    liveClass: any,
    user: any,
  ): Promise<ClassroomAccessSession> {
    const domain = this.getDomain();
    const roomId =
      liveClass.meetingRoomId?.trim() ||
      this.generateRoomName(liveClass.academyId, liveClass.id);

    const displayName =
      `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
      user.email ||
      'Student';

    const jwtToken = this.generateJwt(roomId, user, false);

    return {
      provider: this.name,
      roomId,
      roomName: roomId,
      domain,
      jwtToken,
      isHost: false,
      displayName,
      userEmail: user.email,
      meetingPassword: liveClass.meetingPassword || null,
      subject: liveClass.title,
      features: {
        screenShare: false,
        chat: true,
        raiseHand: true,
        tileView: true,
        recording: false,
        muteOthers: false,
      },
    };
  }

  async endRoom(roomId: string): Promise<boolean> {
    this.logger.log(`Room ${roomId} ended.`);
    return true;
  }
}
