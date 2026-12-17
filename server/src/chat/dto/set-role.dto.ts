import { IsBoolean } from 'class-validator';

export class SetRoleDto {
  @IsBoolean()
  isAdmin: boolean;
}
