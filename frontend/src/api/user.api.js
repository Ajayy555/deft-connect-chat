import axios from './axiosInstance';

export const getUsers = () => axios.get('/users');
export const getWorkspaceUsers = () => axios.get('/users/workspace');

export const getMe = () => axios.get('/users/me');

export const createUser = (data) => axios.post('/users', data);

export const updateProfile = (data) => {
  if (data instanceof FormData) {
    return axios.patch('/users/profile', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  }
  return axios.patch('/users/profile', data);
};

export const deleteUser = (id) => axios.delete(`/users/${id}`);
