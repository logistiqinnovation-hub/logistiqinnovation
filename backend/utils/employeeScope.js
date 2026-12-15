/**
 * One definition of "employee" for HR screens (HR Home, Employees list,
 * Attendance Tracking), so their counts agree.
 *
 * Employees = users of the company (any status) whose role is NOT one of these.
 * Drivers, customers and contacts have their own screens; admins own the account.
 */
export const NON_EMPLOYEE_ROLES = ['admin', 'superadmin', 'driver', 'contact', 'customer'];

export const employeeRoleFilter = () => ({ $nin: [...NON_EMPLOYEE_ROLES] });

/**
 * Roles whose attendance is tracked (login sessions / attendance records).
 * Shared by the Attendance list and the HR Home "Present Today" count.
 */
export const ATTENDANCE_TRACKED_ROLES = [
  'hr', 'dispatcher', 'Fleet Maintenance Manager', 'safety officer', 'Compliance Manager',
  'accountant', 'Maintenance Crew (Mechanics)', 'admin'
];
