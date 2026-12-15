export const STATUSES = ['Wishlist', 'Applied', 'OA', 'Interview', 'Offer', 'Rejected'];

export const JOB_TYPES = ['Full-time', 'Internship', 'Contract'];

export const SORT_MAP = {
  updated_desc: { updatedAt: -1 },
  applied_desc: { appliedDate: -1 },
  applied_asc: { appliedDate: 1 },
  company_asc: { company: 1 },
};

export const REFRESH_COOKIE_NAME = 'jt_refresh';
