import {
  Injectable,
  HttpException,
  HttpStatus,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, QueryFilter } from 'mongoose';
import {
  Report,
  ReportDocument,
  ReportStatus,
  ReportType,
} from './schemas/report.schema';
import { Ban, BanDocument } from './schemas/ban.schema';
import { Mute, MuteDocument } from './schemas/mute.schema';
import { CreateReportDto } from './dto/create-report.dto';
import { BanUserDto } from './dto/ban-user.dto';
import { MuteUserDto } from './dto/mute-user.dto';
import { SpamDetectionService } from './spam-detection.service';
import { AbuseFilterService } from './abuse-filter.service';

@Injectable()
export class ModerationService {
  constructor(
    @InjectModel(Report.name) private reportModel: Model<Report>,
    @InjectModel(Ban.name) private banModel: Model<Ban>,
    @InjectModel(Mute.name) private muteModel: Model<Mute>,
    private spamDetectionService: SpamDetectionService,
    private abuseFilterService: AbuseFilterService,
  ) {}

  /**
   * Create a new report
   */
  async createReport(
    createReportDto: CreateReportDto,
    reporterId: string,
  ): Promise<ReportDocument> {
    // Prevent self-reporting
    if (createReportDto.reportedUser === reporterId) {
      throw new BadRequestException('Cannot report yourself');
    }

    // Check for duplicate recent reports
    const recentReport = await this.reportModel.findOne({
      reportedBy: new Types.ObjectId(reporterId),
      reportedUser: new Types.ObjectId(createReportDto.reportedUser),
      createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }, // Last 24 hours
    });

    if (recentReport) {
      throw new BadRequestException(
        'You have already reported this user recently',
      );
    }

    // Calculate severity based on type
    let severity = 1;
    switch (createReportDto.type) {
      case ReportType.HARASSMENT:
      case ReportType.IMPERSONATION:
        severity = 7;
        break;
      case ReportType.INAPPROPRIATE_CONTENT:
        severity = 5;
        break;
      case ReportType.SPAM:
        severity = 3;
        break;
      default:
        severity = 2;
    }

    const report = new this.reportModel({
      ...createReportDto,
      reportedBy: new Types.ObjectId(reporterId),
      reportedUser: new Types.ObjectId(createReportDto.reportedUser),
      messageId: createReportDto.messageId
        ? new Types.ObjectId(createReportDto.messageId)
        : undefined,
      conversationId: createReportDto.conversationId
        ? new Types.ObjectId(createReportDto.conversationId)
        : undefined,
      severity,
      status: ReportStatus.PENDING,
    });

    return report.save();
  }

  /**
   * Get all reports (for admin)
   */
  async getAllReports(
    status?: ReportStatus,
    limit: number = 50,
    skip: number = 0,
  ): Promise<ReportDocument[]> {
    const query: QueryFilter<Report> = {};
    if (status) {
      query.status = status;
    }

    return this.reportModel
      .find(query)
      .populate('reportedBy', 'username email')
      .populate('reportedUser', 'username email')
      .populate('reviewedBy', 'username')
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip(skip)
      .exec();
  }

  /**
   * Get reports for a specific user
   */
  async getUserReports(userId: string): Promise<ReportDocument[]> {
    return this.reportModel
      .find({ reportedUser: new Types.ObjectId(userId) })
      .populate('reportedBy', 'username email')
      .populate('reviewedBy', 'username')
      .sort({ createdAt: -1 })
      .exec();
  }

  /**
   * Update report status
   */
  async updateReportStatus(
    reportId: string,
    status: ReportStatus,
    reviewerId: string,
    notes?: string,
  ): Promise<ReportDocument> {
    const report = await this.reportModel.findById(reportId);
    if (!report) {
      throw new NotFoundException('Report not found');
    }

    report.status = status;
    report.reviewedBy = new Types.ObjectId(reviewerId);
    if (notes) {
      report.reviewNotes = notes;
    }
    if (status === ReportStatus.RESOLVED || status === ReportStatus.DISMISSED) {
      report.resolvedAt = new Date();
    }

    return report.save();
  }

  /**
   * Ban a user
   */
  async banUser(banUserDto: BanUserDto, adminId: string): Promise<BanDocument> {
    // Check if user is already banned
    const existingBan = await this.banModel.findOne({
      userId: new Types.ObjectId(banUserDto.userId),
      isActive: true,
    });

    if (existingBan) {
      throw new BadRequestException('User is already banned');
    }

    const ban = new this.banModel({
      userId: new Types.ObjectId(banUserDto.userId),
      bannedBy: new Types.ObjectId(adminId),
      reason: banUserDto.reason,
      expiresAt: banUserDto.expiresAt
        ? new Date(banUserDto.expiresAt)
        : undefined,
      isActive: true,
    });

    return ban.save();
  }

  /**
   * Unban a user
   */
  async unbanUser(userId: string, adminId: string): Promise<void> {
    const ban = await this.banModel.findOne({
      userId: new Types.ObjectId(userId),
      isActive: true,
    });

    if (!ban) {
      throw new NotFoundException('User is not banned');
    }

    ban.isActive = false;
    ban.revokedAt = new Date();
    ban.revokedBy = new Types.ObjectId(adminId);
    await ban.save();
  }

  /**
   * Check if user is banned
   */
  async isUserBanned(userId: string): Promise<boolean> {
    const ban = await this.banModel.findOne({
      userId: new Types.ObjectId(userId),
      isActive: true,
      $or: [
        { expiresAt: null }, // Permanent ban
        { expiresAt: { $gt: new Date() } }, // Not expired
      ],
    });

    return !!ban;
  }

  /**
   * Get user's active ban
   */
  async getUserBan(userId: string): Promise<BanDocument | null> {
    return this.banModel
      .findOne({
        userId: new Types.ObjectId(userId),
        isActive: true,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      })
      .populate('bannedBy', 'username')
      .exec();
  }

  /**
   * Mute a user
   */
  async muteUser(
    muteUserDto: MuteUserDto,
    mutedBy: string,
  ): Promise<MuteDocument> {
    const mute = new this.muteModel({
      userId: new Types.ObjectId(muteUserDto.userId),
      mutedBy: new Types.ObjectId(mutedBy),
      conversationId: muteUserDto.conversationId
        ? new Types.ObjectId(muteUserDto.conversationId)
        : undefined,
      expiresAt: muteUserDto.expiresAt
        ? new Date(muteUserDto.expiresAt)
        : undefined,
      reason: muteUserDto.reason,
      isActive: true,
    });

    return mute.save();
  }

  /**
   * Unmute a user
   */
  async unmuteUser(userId: string, conversationId?: string): Promise<void> {
    const query: QueryFilter<Mute> = {
      userId: new Types.ObjectId(userId),
      isActive: true,
    };

    if (conversationId) {
      query.conversationId = new Types.ObjectId(conversationId);
    } else {
      query.conversationId = null; // Global mute
    }

    await this.muteModel.updateMany(query, {
      isActive: false,
    });
  }

  /**
   * Check if user is muted in a conversation
   */
  async isUserMuted(userId: string, conversationId?: string): Promise<boolean> {
    const query: QueryFilter<Mute> = {
      userId: new Types.ObjectId(userId),
      isActive: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    };

    // Check for global mute or conversation-specific mute
    if (conversationId) {
      query.$or = [
        { conversationId: null }, // Global mute applies to all
        { conversationId: new Types.ObjectId(conversationId) },
      ];
    } else {
      query.conversationId = null; // Only check global mute
    }

    const mute = await this.muteModel.findOne(query);
    return !!mute;
  }

  /**
   * Check message for spam/abuse before sending
   */
  async enforceMessageRate(userId: string): Promise<void> {
    const { isExceeding } = await this.spamDetectionService.checkMessageRate(
      userId,
      1,
    );
    if (isExceeding)
      throw new HttpException(
        'Message rate limit exceeded. Please slow down.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
  }

  async checkMessageBeforeSend(
    content: string,
    userId: string,
  ): Promise<{
    allowed: boolean;
    reason?: string;
    shouldFlag: boolean;
  }> {
    // Check if user is banned
    const isBanned = await this.isUserBanned(userId);
    if (isBanned) {
      return {
        allowed: false,
        reason: 'Your account has been banned',
        shouldFlag: false,
      };
    }

    // Check message rate
    const rateCheck = await this.spamDetectionService.checkMessageRate(
      userId,
      1,
    );
    if (rateCheck.isExceeding) {
      return {
        allowed: false,
        reason: 'Message rate limit exceeded. Please slow down.',
        shouldFlag: true,
      };
    }

    // Check for duplicate messages
    const duplicateCheck =
      await this.spamDetectionService.checkDuplicateMessages(userId, content);
    if (duplicateCheck.isDuplicate) {
      return {
        allowed: false,
        reason: 'Duplicate message detected',
        shouldFlag: true,
      };
    }

    // Check for spam
    const spamCheck = this.spamDetectionService.checkSpam(content);
    if (spamCheck.isSpam) {
      return {
        allowed: false,
        reason: 'Message flagged as spam',
        shouldFlag: true,
      };
    }

    // Check for abuse
    const abuseCheck = this.abuseFilterService.checkAbuse(content);
    if (abuseCheck.isAbusive) {
      return {
        allowed: false,
        reason: 'Message contains inappropriate content',
        shouldFlag: true,
      };
    }

    return { allowed: true, shouldFlag: false };
  }

  /**
   * Get moderation statistics
   */
  async getModerationStats(): Promise<{
    pendingReports: number;
    activeBans: number;
    activeMutes: number;
    reportsLast24h: number;
  }> {
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [pendingReports, activeBans, activeMutes, reportsLast24h] =
      await Promise.all([
        this.reportModel.countDocuments({ status: ReportStatus.PENDING }),
        this.banModel.countDocuments({ isActive: true }),
        this.muteModel.countDocuments({ isActive: true }),
        this.reportModel.countDocuments({ createdAt: { $gte: last24h } }),
      ]);

    return {
      pendingReports,
      activeBans,
      activeMutes,
      reportsLast24h,
    };
  }
}
