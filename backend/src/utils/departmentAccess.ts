import { Request } from 'express';
import { Types } from 'mongoose';
import {
  ClassAdvisorAssignment,
  Faculty,
  FacultyAssignment,
  IFaculty,
  IStudent,
} from '../models';
import { ApiError } from './ApiError';

export interface FacultyDepartmentContext {
  faculty: IFaculty;
  departmentId: Types.ObjectId;
  allowedSectionIds: string[];
}

export function isDepartmentScopedRole(role?: string): boolean {
  return role === 'HOD' || role === 'FACULTY' || role === 'CLASS_ADVISOR';
}

/**
 * Resolves the authoritative departmentId (and assigned sectionIds for Faculty/Class Advisor)
 * from the signed-in user's Faculty record. Never trusts a departmentId sent by the browser.
 */
export async function getFacultyDepartmentContext(
  req: Request
): Promise<FacultyDepartmentContext> {
  if (!req.user) {
    throw ApiError.unauthorized('Authentication required');
  }

  const faculty = await Faculty.findOne({ userId: req.user.userId }).lean<IFaculty>();
  if (!faculty || !faculty.departmentId) {
    throw ApiError.forbidden(
      'No department is assigned to your account. Please contact the administrator.'
    );
  }

  const requestedDeptId =
    (typeof req.query.departmentId === 'string' && req.query.departmentId.trim()) ||
    (typeof req.body?.departmentId === 'string' && req.body.departmentId.trim()) ||
    undefined;

  if (requestedDeptId && requestedDeptId !== faculty.departmentId.toString()) {
    throw ApiError.forbidden(
      'Access denied. You can only access records in your assigned department.'
    );
  }

  let allowedSectionIds: string[] = [];
  if (req.user.role === 'FACULTY' || req.user.role === 'CLASS_ADVISOR') {
    const [subAssigns, advAssigns] = await Promise.all([
      FacultyAssignment.find({
        facultyId: faculty._id,
        departmentId: faculty.departmentId,
        status: 'active',
      }).distinct('sectionId'),
      ClassAdvisorAssignment.find({
        facultyId: faculty._id,
        departmentId: faculty.departmentId,
        status: 'active',
      }).distinct('sectionId'),
    ]);
    allowedSectionIds = [...new Set([...subAssigns.map(String), ...advAssigns.map(String)])];
  }

  return {
    faculty,
    departmentId: faculty.departmentId,
    allowedSectionIds,
  };
}

/**
 * Verifies that an HOD, Faculty, or Class Advisor can access the given student.
 * - HOD: student must belong to the HOD's assigned department.
 * - Faculty / Class Advisor: student must belong to their assigned department AND one of their assigned sections.
 */
export async function assertStudentInDepartmentScope(
  req: Request,
  student: IStudent
): Promise<void> {
  if (!req.user || !isDepartmentScopedRole(req.user.role)) return;

  const { departmentId, allowedSectionIds } = await getFacultyDepartmentContext(req);
  if (student.departmentId.toString() !== departmentId.toString()) {
    throw ApiError.forbidden(
      'Access denied. You can only access students in your assigned department.'
    );
  }

  if (req.user.role === 'FACULTY' || req.user.role === 'CLASS_ADVISOR') {
    if (!allowedSectionIds.includes(student.sectionId.toString())) {
      throw ApiError.forbidden(
        'Access denied. You can only access students in your assigned classes.'
      );
    }
  }
}
