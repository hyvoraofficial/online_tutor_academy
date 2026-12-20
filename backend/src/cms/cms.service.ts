import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePageDto } from './dto/create-page.dto';
import { CreateTestimonialDto } from './dto/create-testimonial.dto';
import { SubmitContactDto } from './dto/submit-contact.dto';
import { SubmitAdmissionEnquiryDto } from './dto/submit-admission-enquiry.dto';

@Injectable()
export class CmsService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // WEBSITE PAGES CRUD OPERATIONS
  // ==========================================

  async createPage(academyId: string, dto: CreatePageDto) {
    const slugExists = await this.prisma.websitePage.findFirst({
      where: { academyId, slug: dto.slug.toLowerCase(), deletedAt: null },
    });

    if (slugExists) {
      throw new BadRequestException(
        `Slug path "${dto.slug}" is already mapped.`,
      );
    }

    return this.prisma.websitePage.create({
      data: {
        academyId,
        title: dto.title,
        slug: dto.slug.toLowerCase(),
        content: dto.content,
        status: dto.status,
        metaTitle: dto.metaTitle,
        metaDescription: dto.metaDescription,
      },
    });
  }

  async findAllPages(academyId: string) {
    return this.prisma.websitePage.findMany({
      where: { academyId, deletedAt: null },
      orderBy: { title: 'asc' },
    });
  }

  async findOnePage(academyId: string, slug: string) {
    const page = await this.prisma.websitePage.findFirst({
      where: {
        academyId,
        slug: slug.toLowerCase(),
        status: 'published',
        deletedAt: null,
      },
    });

    if (!page) {
      throw new NotFoundException(`CMS Page with slug "${slug}" not found.`);
    }

    return page;
  }

  async removePage(academyId: string, id: string) {
    const page = await this.prisma.websitePage.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!page) {
      throw new NotFoundException(`Page details not found.`);
    }

    return this.prisma.websitePage.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // ==========================================
  // TESTIMONIALS CRUD OPERATIONS
  // ==========================================

  async createTestimonial(academyId: string, dto: CreateTestimonialDto) {
    return this.prisma.testimonial.create({
      data: {
        academyId,
        authorName: dto.authorName,
        authorRole: dto.authorRole,
        content: dto.content,
        avatarId: dto.avatarId,
        rating: dto.rating,
        isFeatured: dto.isFeatured || false,
      },
    });
  }

  async findAllTestimonials(academyId: string) {
    return this.prisma.testimonial.findMany({
      where: { academyId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ==========================================
  // CONTACT QUERY OPERATIONS
  // ==========================================

  async submitContact(academyId: string, dto: SubmitContactDto) {
    return this.prisma.contactEnquiry.create({
      data: {
        academyId,
        name: dto.name,
        email: dto.email,
        phone: dto.phone,
        subject: dto.subject,
        message: dto.message,
        status: 'pending',
      },
    });
  }

  async findContacts(academyId: string) {
    return this.prisma.contactEnquiry.findMany({
      where: { academyId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async resolveContact(
    academyId: string,
    resolvedBy: string,
    id: string,
    notes: string,
  ) {
    const query = await this.prisma.contactEnquiry.findFirst({
      where: { id, academyId, deletedAt: null },
    });

    if (!query) {
      throw new NotFoundException('Contact query not found.');
    }

    return this.prisma.contactEnquiry.update({
      where: { id },
      data: {
        status: 'resolved',
        responseNotes: notes,
        resolvedBy,
      },
    });
  }

  // ==========================================
  // ADMISSION ENQUIRY OPERATIONS
  // ==========================================

  async submitAdmissionEnquiry(
    academyId: string,
    dto: SubmitAdmissionEnquiryDto,
  ) {
    if (dto.courseId) {
      const course = await this.prisma.course.findFirst({
        where: { id: dto.courseId, academyId, deletedAt: null },
      });
      if (!course)
        throw new BadRequestException(
          'Target Course is invalid or deactivated.',
        );
    }

    return this.prisma.admissionEnquiry.create({
      data: {
        academyId,
        studentFirstName: dto.studentFirstName,
        studentLastName: dto.studentLastName,
        dateOfBirth: new Date(dto.dateOfBirth),
        courseId: dto.courseId || null,
        parentName: dto.parentName,
        parentPhone: dto.parentPhone,
        parentEmail: dto.parentEmail,
        status: 'pending',
      },
    });
  }

  async getAdmissionEnquiries(academyId: string) {
    return this.prisma.admissionEnquiry.findMany({
      where: { academyId, deletedAt: null },
      include: { course: { select: { id: true, name: true, code: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  // ==========================================
  // GALLERY ALBUMS CRUD (TENANT-ISOLATED)
  // ==========================================

  async findGalleryAlbums(academyId: string) {
    return this.prisma.galleryAlbum.findMany({
      where: { academyId, deletedAt: null },
      include: {
        images: {
          where: { deletedAt: null },
          orderBy: { displayOrder: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async createGalleryAlbum(
    academyId: string,
    dto: {
      title: string;
      description?: string;
      coverImageId?: string;
      isPublic?: boolean;
    },
  ) {
    if (dto.coverImageId) {
      const asset = await this.prisma.mediaFile.findFirst({
        where: { id: dto.coverImageId, academyId, deletedAt: null },
        select: { id: true },
      });
      if (!asset) {
        throw new BadRequestException(
          'Cover image media file does not exist in this academy.',
        );
      }
    }

    return this.prisma.galleryAlbum.create({
      data: {
        academyId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        coverImageId: dto.coverImageId || null,
        isPublic: dto.isPublic !== undefined ? dto.isPublic : true,
      },
    });
  }

  async updateGalleryAlbum(
    academyId: string,
    id: string,
    dto: {
      title?: string;
      description?: string;
      coverImageId?: string;
      isPublic?: boolean;
    },
  ) {
    const album = await this.prisma.galleryAlbum.findFirst({
      where: { id, academyId, deletedAt: null },
    });
    if (!album) {
      throw new NotFoundException('Gallery album not found.');
    }

    if (dto.coverImageId) {
      const asset = await this.prisma.mediaFile.findFirst({
        where: { id: dto.coverImageId, academyId, deletedAt: null },
        select: { id: true },
      });
      if (!asset) {
        throw new BadRequestException(
          'Cover image media file does not exist in this academy.',
        );
      }
    }

    return this.prisma.galleryAlbum.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.description !== undefined && {
          description: dto.description.trim() || null,
        }),
        ...(dto.coverImageId !== undefined && {
          coverImageId: dto.coverImageId || null,
        }),
        ...(dto.isPublic !== undefined && { isPublic: dto.isPublic }),
      },
    });
  }

  async removeGalleryAlbum(academyId: string, id: string) {
    const album = await this.prisma.galleryAlbum.findFirst({
      where: { id, academyId, deletedAt: null },
    });
    if (!album) {
      throw new NotFoundException('Gallery album not found.');
    }

    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      await tx.galleryImage.updateMany({
        where: { albumId: id, academyId, deletedAt: null },
        data: { deletedAt: now },
      });
      await tx.galleryAlbum.update({
        where: { id },
        data: { deletedAt: now },
      });
      return { id, deleted: true };
    });
  }
}
