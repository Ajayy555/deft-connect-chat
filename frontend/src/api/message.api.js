import axios from './axiosInstance';

export const getMessages = (conversationId, before) =>
  axios.get(`/conversations/${conversationId}/messages`, {
    params: before ? { before } : {},
  });

export const sendMessage = (conversationId, data) =>
  axios.post(`/conversations/${conversationId}/messages`, data);

export const uploadFile = (conversationId, formData) =>
  axios.post(`/conversations/${conversationId}/messages/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export const markSeen = (messageId) =>
  axios.patch(`/messages/${messageId}/seen`);
