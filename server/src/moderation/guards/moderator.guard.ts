import type { AuthenticatedRequest } from '../../auth/identity';
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { UsersService } from '../../users/users.service';

@Injectable()
export class ModeratorGuard implements CanActivate {
  constructor(private usersService: UsersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user || !user.userId) {
      throw new ForbiddenException('Authentication required');
    }

    const dbUser = await this.usersService.findById(user.userId);
    if (!dbUser || (!dbUser.isAdmin && !dbUser.isModerator)) {
      throw new ForbiddenException('Moderator or Admin privileges required');
    }

    return true;
  }
}
