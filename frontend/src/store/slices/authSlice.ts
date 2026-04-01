import { createSlice, createAsyncThunk, type PayloadAction } from "@reduxjs/toolkit"
import api from "../../services/api"
import type { User, ApiResponse } from "../../types"

interface AuthState {
  user: User | null
  token: string | null
  isLoading: boolean
  error: string | null
  isAuthenticated: boolean
}

// Check local storage for normal user or admin data
const storedUser = localStorage.getItem("user");
const storedAdmin = localStorage.getItem("adminData");
const storedToken = localStorage.getItem("token") || localStorage.getItem("adminToken");

let initialUser = null;
if (storedUser && storedUser !== "null" && storedUser !== "undefined") {
  try {
    initialUser = JSON.parse(storedUser);
  } catch (e) {
    console.error("Error parsing storedUser:", e);
    localStorage.removeItem("user");
  }
} else if (storedAdmin && storedAdmin !== "null" && storedAdmin !== "undefined") {
  try {
    initialUser = JSON.parse(storedAdmin);
    if (initialUser) initialUser.role = "admin";
  } catch (e) {
    console.error("Error parsing storedAdmin:", e);
    localStorage.removeItem("adminData");
  }
}

const initialState: AuthState = {
  user: initialUser,
  token: storedToken,
  isLoading: false,
  error: null,
  isAuthenticated: !!storedToken,
}

// Async thunks for API calls
export const loginUser = createAsyncThunk(
  "auth/login",
  async (credentials: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const response = await api.post<ApiResponse<{ user: User; token: string }>>("/auth/login", credentials)
      const { user, token } = response.data.data
      localStorage.setItem("token", token)
      localStorage.setItem("user", JSON.stringify(user))
      return { user, token }
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || "Login failed")
    }
  },
)

export const registerUser = createAsyncThunk(
  "auth/register",
  async (
    userData: {
      name: string
      email: string
      password: string
      phone?: string
      role?: "customer" | "restaurant"
    },
    { rejectWithValue },
  ) => {
    try {
      const response = await api.post<ApiResponse<{ user: User; token: string }>>("/auth/register", userData)
      const { user, token } = response.data.data
      localStorage.setItem("token", token)
      localStorage.setItem("user", JSON.stringify(user))
      return { user, token }
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || "Registration failed")
    }
  },
)

export const updateProfile = createAsyncThunk(
  "auth/updateProfile",
  async (
    userData: {
      name?: string
      phone?: string
      address?: string
    },
    { rejectWithValue },
  ) => {
    try {
      const response = await api.put<ApiResponse<User>>("/auth/profile", userData)
      const user = response.data.data
      localStorage.setItem("user", JSON.stringify(user))
      return user
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || "Profile update failed")
    }
  },
)

export const changePassword = createAsyncThunk(
  "auth/changePassword",
  async (
    passwordData: {
      currentPassword: string
      newPassword: string
    },
    { rejectWithValue },
  ) => {
    try {
      await api.put("/auth/change-password", passwordData)
      return "Password changed successfully"
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || "Password change failed")
    }
  },
)

export const getProfile = createAsyncThunk(
  "auth/getProfile",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get<ApiResponse<User>>("/auth/me")
      // The backend returns { success: true, user: { ... } }
      // Our ApiResponse type expects data: T, but backend sends user: T
      // Let's normalize it here
      const user = (response.data as any).user || response.data.data
      localStorage.setItem("user", JSON.stringify(user))
      return user
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || "Failed to fetch profile")
    }
  },
  {
    condition: (_, { getState }) => {
      const { auth } = getState() as { auth: AuthState }
      if (auth.isLoading) return false
    }
  }
)

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    logout: (state) => {
      state.user = null
      state.token = null
      state.isAuthenticated = false
      state.error = null
      localStorage.removeItem("token")
      localStorage.removeItem("user")
    },
    clearError: (state) => {
      state.error = null
    },
    setUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload
      localStorage.setItem("user", JSON.stringify(action.payload))
    },
  },
  extraReducers: (builder) => {
    builder
      // Login
      .addCase(loginUser.pending, (state) => {
        state.isLoading = true
        state.error = null
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.isLoading = false
        state.user = action.payload.user
        state.token = action.payload.token
        state.isAuthenticated = true
        state.error = null
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.isLoading = false
        state.error = action.payload as string
        state.isAuthenticated = false
      })
      // Register
      .addCase(registerUser.pending, (state) => {
        state.isLoading = true
        state.error = null
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.isLoading = false
        state.user = action.payload.user
        state.token = action.payload.token
        state.isAuthenticated = true
        state.error = null
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.isLoading = false
        state.error = action.payload as string
        state.isAuthenticated = false
      })
      // Update Profile
      .addCase(updateProfile.pending, (state) => {
        state.isLoading = true
        state.error = null
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.isLoading = false
        state.user = action.payload
        state.error = null
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.isLoading = false
        state.error = action.payload as string
      })
      // Change Password
      .addCase(changePassword.pending, (state) => {
        state.isLoading = true
        state.error = null
      })
      .addCase(changePassword.fulfilled, (state) => {
        state.isLoading = false
        state.error = null
      })
      .addCase(changePassword.rejected, (state, action) => {
        state.isLoading = false
        state.error = action.payload as string
      })
      // Get Profile
      .addCase(getProfile.pending, (state) => {
        state.isLoading = true
      })
      .addCase(getProfile.fulfilled, (state, action) => {
        state.isLoading = false
        state.user = action.payload
        state.isAuthenticated = true
      })
      .addCase(getProfile.rejected, (state) => {
        state.isLoading = false
      })
  },
})

export const { logout, clearError, setUser } = authSlice.actions
export default authSlice.reducer   