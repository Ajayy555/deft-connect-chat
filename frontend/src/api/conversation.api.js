import axios from './axiosInstance';

export const getConversations = () => axios.get('/conversations');

export const getOrCreateDirect = (userId) =>
  axios.post(`/conversations/direct/${userId}`);

export const createGroup = (data) => axios.post('/conversations/group', data);

export const updateMembers = (id, data) =>
  axios.patch(`/conversations/${id}/members`, data);

export const deleteConversation = (id) =>
  axios.delete(`/conversations/${id}`);

export const markConversationSeen = (id) =>
  axios.patch(`/conversations/${id}/seen`);
