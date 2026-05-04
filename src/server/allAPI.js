const serverURL = "http://localhost:3001";
const localUsersKey = "emsUsers";

const createResponse = (status, data) => ({
  data,
  status,
  ok: status >= 200 && status < 300,
});

const isDatabaseUnavailable = (result) => result?.status === 503;

const getLocalUsers = () => {
  const users = localStorage.getItem(localUsersKey);
  return users ? JSON.parse(users) : [];
};

const saveLocalUsers = (users) => {
  localStorage.setItem(localUsersKey, JSON.stringify(users));
};

const createUserId = () => {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}`;
};

const getUserId = (user) => user.id || user._id;

const getLocalUsersAPI = () => createResponse(200, getLocalUsers());

const addLocalUserAPI = (userData) => {
  const users = getLocalUsers();
  const email = userData.email.trim().toLowerCase();
  const userAlreadyExists = users.some(
    (user) => user.email?.toLowerCase() === email,
  );

  if (userAlreadyExists) {
    return createResponse(409, { message: "User already exists" });
  }

  const newUser = {
    id: createUserId(),
    username: userData.username.trim(),
    email,
    salary: Number(userData.salary),
  };

  saveLocalUsers([newUser, ...users]);
  return createResponse(201, newUser);
};

const editLocalUserAPI = (userId, userData) => {
  const users = getLocalUsers();
  const selectedUser = users.find((user) => String(getUserId(user)) === userId);

  if (!selectedUser) {
    return createResponse(404, { error: "User not found" });
  }

  const email = userData.email.trim().toLowerCase();
  const userAlreadyExists = users.some(
    (user) =>
      String(getUserId(user)) !== userId && user.email?.toLowerCase() === email,
  );

  if (userAlreadyExists) {
    return createResponse(409, { message: "User already exists" });
  }

  const updatedUsers = users.map((user) =>
    String(getUserId(user)) === userId
      ? {
          ...user,
          username: userData.username.trim(),
          email,
          salary: Number(userData.salary),
        }
      : user,
  );

  saveLocalUsers(updatedUsers);
  return createResponse(
    200,
    updatedUsers.find((user) => String(getUserId(user)) === userId),
  );
};

const deleteLocalUserAPI = (userId) => {
  const users = getLocalUsers();
  const selectedUser = users.find((user) => String(getUserId(user)) === userId);

  if (!selectedUser) {
    return createResponse(404, { error: "User not found" });
  }

  saveLocalUsers(users.filter((user) => String(getUserId(user)) !== userId));
  return createResponse(200, selectedUser);
};

const request = async (path, options = {}) => {
  try {
    const response = await fetch(`${serverURL}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
      ...options,
    });

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    return createResponse(response.status, data);
  } catch {
    return createResponse(503, { error: "Server is not available" });
  }
};

// get all users api : called by dashboard component when it opens
export const getAllUsersAPI = async () => {
  const result = await request("/users");
  return isDatabaseUnavailable(result) ? getLocalUsersAPI() : result;
};
// add user api : called by manage component when add button is pressed
export const addUserAPI = async (userData) => {
  const result = await request("/users", {
    method: "POST",
    body: JSON.stringify(userData),
  });

  return isDatabaseUnavailable(result) ? addLocalUserAPI(userData) : result;
};
// edit user api : called by manage component when edit button is pressed
export const editUserAPI = async (userId, userData) => {
  const result = await request(`/users/${userId}`, {
    method: "PUT",
    body: JSON.stringify(userData),
  });

  return isDatabaseUnavailable(result)
    ? editLocalUserAPI(userId, userData)
    : result;
};
// delete user api : called by dashboard component when delete button is pressed
export const deleteUserAPI = async (userId) => {
  const result = await request(`/users/${userId}`, {
    method: "DELETE",
  });

  return isDatabaseUnavailable(result) ? deleteLocalUserAPI(userId) : result;
};
