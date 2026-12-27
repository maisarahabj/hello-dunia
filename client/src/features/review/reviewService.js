import { activityRequest } from '../../services/activitySessionService.js'
export const getReviewStatus = signal => activityRequest('/api/review/status', { signal })
export const getReviewForm = signal => activityRequest('/api/review/form', { signal })
export const submitReview = body => activityRequest('/api/review/submit', { body })
export function announceFeedbackSubmitted() { window.dispatchEvent(new Event('dunia-feedback-submitted')) }
