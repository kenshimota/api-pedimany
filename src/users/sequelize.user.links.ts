import { Op, type ModelStatic, type WhereOptions } from 'sequelize';
import type { UserClient } from '../models/user-client.model';
import type { User } from '../models/user.model';

export interface UserLinkConflictModels {
  User: ModelStatic<User>;
  UserClient: ModelStatic<UserClient>;
}

/**
 * Finds client identifiers actively linked to other users.
 *
 * @param models - User and user client link models.
 * @param clientIds - Candidate client identifiers.
 * @param excludeUserId - Optional user identifier excluded from the check.
 * @returns Conflicting client identifiers linked to active users.
 */
export async function findActiveClientLinkConflicts(
  models: UserLinkConflictModels,
  clientIds: readonly number[],
  excludeUserId?: number,
): Promise<number[]> {
  const uniqueIds = [...new Set(clientIds)];

  if (uniqueIds.length === 0) {
    return [];
  }

  const where: WhereOptions = { clientId: { [Op.in]: uniqueIds } };
  if (excludeUserId !== undefined) {
    (where as Record<string, unknown>).userId = { [Op.ne]: excludeUserId };
  }

  const links = await models.UserClient.findAll({
    where,
    attributes: ['clientId'],
    include: [
      {
        model: models.User,
        as: 'user',
        attributes: [],
        where: { active: true },
        required: true,
      },
    ],
  });

  return [...new Set(links.map((link) => link.clientId))];
}
