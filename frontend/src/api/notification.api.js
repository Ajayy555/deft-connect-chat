import axios from './axiosInstance';

export const getNotifications = () => axios.get('/notifications');

export const markAsRead = (id) => axios.patch(`/notifications/${id}/read`);

export const markAllAsRead = () => axios.patch('/notifications/mark-all-read');
