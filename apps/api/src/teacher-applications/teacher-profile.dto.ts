import { ApiProperty } from '@nestjs/swagger';
import {
  MAX_TEACHER_BIO_LENGTH,
  MAX_VIDEO_URL_LENGTH,
  type TeacherProfile,
  type PublicTeacherProfile,
} from '@ma3afer/shared';

export class TeacherProfileDto implements TeacherProfile {
  @ApiProperty({
    type: String,
    nullable: true,
    maxLength: MAX_TEACHER_BIO_LENGTH,
  })
  bio!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'uri',
    maxLength: MAX_VIDEO_URL_LENGTH,
  })
  introVideoUrl!: string | null;
}

class ProfileListingDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;
}

class ProfileCourseDto extends ProfileListingDto {
  @ApiProperty({ type: [ProfileListingDto] })
  freePreviews!: ProfileListingDto[];
}

export class PublicTeacherProfileDto
  extends TeacherProfileDto
  implements PublicTeacherProfile
{
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  displayName!: string | null;

  @ApiProperty({ type: [ProfileCourseDto] })
  courses!: ProfileCourseDto[];
}
