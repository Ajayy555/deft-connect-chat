import axios from './axiosInstance';

export const login = (email, password) =>
  axios.post('/auth/login', { email, password });

export const logout = () => axios.post('/auth/logout');

export const refresh = () => axios.post('/auth/refresh');
