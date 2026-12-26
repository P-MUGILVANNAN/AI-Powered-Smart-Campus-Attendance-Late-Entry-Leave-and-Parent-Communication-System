import { Types } from 'mongoose';
import { Parent, ParentStudentLink } from '../models';
import { ApiError } from '../utils/ApiError';

export async function getParentLinkedStudentIds(
  userId: string,
  requestedStudentId?: string
): Promise<{ parentId: Types.ObjectId; linkedStudentIds: Types.ObjectId[] }> {
  const parent = await Parent.findOne({ userId }).lean();
  if (!parent) {
    throw ApiError.forbidden('Parent profile not found');
  }

  const linkedStudentIds = (await ParentStudentLink.find({ parentId: parent._id }).distinct(
    'studentId'
  )) as Types.ObjectId[];

  if (requestedStudentId) {
    const isLinked = linkedStudentIds.some((id) => id.toString() === requestedStudentId);
    if (!isLinked) {
      throw ApiError.forbidden('Access denied. You can only access your linked student.');
    }
  }

  return { parentId: parent._id as Types.ObjectId, linkedStudentIds };
}
