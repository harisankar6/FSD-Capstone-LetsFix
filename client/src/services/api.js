import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { logout } from "../features/auth/authSlice";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const baseQuery = fetchBaseQuery({
  baseUrl: API_URL,
  prepareHeaders: (headers, { getState }) => {
    const token = getState().auth.token;
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return headers;
  },
});

// If the server says the token is invalid/expired, log the user out.
const baseQueryWithAuth = async (args, api, extra) => {
  const result = await baseQuery(args, api, extra);
  const isAuthCall = typeof args === "object" && args.url?.startsWith("/auth/");
  if (result.error?.status === 401 && !isAuthCall && api.getState().auth.token) {
    api.dispatch(logout());
  }
  return result;
};

const qs = (params = {}) => {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v != null));
  return { params: clean };
};

export const api = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithAuth,
  tagTypes: ["Profile", "Service", "Booking", "Provider", "Category", "Admin", "Review"],
  endpoints: (b) => ({
    // ---- auth ----
    login: b.mutation({ query: (body) => ({ url: "/auth/login", method: "POST", body }) }),
    register: b.mutation({ query: (body) => ({ url: "/auth/register", method: "POST", body }) }),

    // ---- public ----
    getMeta: b.query({ query: () => "/meta" }),
    getCategories: b.query({
      query: (all) => ({ url: "/categories", ...(all ? { params: { all: true } } : {}) }),
      providesTags: ["Category"],
    }),
    getProviders: b.query({ query: (p) => ({ url: "/providers", ...qs(p) }), providesTags: ["Provider"] }),
    getProvider: b.query({ query: (id) => `/providers/${id}`, providesTags: ["Provider", "Review", "Service"] }),
    searchServices: b.query({ query: (p) => ({ url: "/services", ...qs(p) }), providesTags: ["Service"] }),

    // ---- provider: profile ----
    getMyProfile: b.query({ query: () => "/providers/me", providesTags: ["Profile"] }),
    saveMyProfile: b.mutation({
      query: (body) => ({ url: "/providers/me", method: "PUT", body }),
      invalidatesTags: ["Profile", "Provider"],
    }),
    uploadDocuments: b.mutation({
      query: (formData) => ({ url: "/providers/me/documents", method: "POST", body: formData }),
      invalidatesTags: ["Profile"],
    }),
    deleteDocument: b.mutation({
      query: (filename) => ({ url: `/providers/me/documents/${filename}`, method: "DELETE" }),
      invalidatesTags: ["Profile"],
    }),

    // ---- provider: services ----
    getMyServices: b.query({ query: () => "/services/mine", providesTags: ["Service"] }),
    createService: b.mutation({
      query: (body) => ({ url: "/services", method: "POST", body }),
      invalidatesTags: ["Service", "Provider"],
    }),
    updateService: b.mutation({
      query: ({ id, ...body }) => ({ url: `/services/${id}`, method: "PUT", body }),
      invalidatesTags: ["Service", "Provider"],
    }),
    deleteService: b.mutation({
      query: (id) => ({ url: `/services/${id}`, method: "DELETE" }),
      invalidatesTags: ["Service", "Provider"],
    }),

    // ---- bookings ----
    createBooking: b.mutation({
      query: (body) => ({ url: "/bookings", method: "POST", body }),
      invalidatesTags: ["Booking"],
    }),
    getMyBookings: b.query({ query: (p) => ({ url: "/bookings/mine", ...qs(p) }), providesTags: ["Booking"] }),
    getProviderBookings: b.query({ query: (p) => ({ url: "/bookings/provider", ...qs(p) }), providesTags: ["Booking"] }),
    updateBookingStatus: b.mutation({
      query: ({ id, status }) => ({ url: `/bookings/${id}/status`, method: "PATCH", body: { status } }),
      invalidatesTags: ["Booking", "Admin"],
    }),

    // ---- reviews ----
    createReview: b.mutation({
      query: (body) => ({ url: "/reviews", method: "POST", body }),
      invalidatesTags: ["Booking", "Review", "Provider", "Admin"],
    }),

    // ---- admin ----
    getAdminStats: b.query({ query: () => "/admin/stats", providesTags: ["Admin"] }),
    getAdminUsers: b.query({ query: (p) => ({ url: "/admin/users", ...qs(p) }), providesTags: ["Admin"] }),
    setUserActive: b.mutation({
      query: ({ id, isActive }) => ({ url: `/admin/users/${id}/active`, method: "PATCH", body: { isActive } }),
      invalidatesTags: ["Admin"],
    }),
    getAdminProviders: b.query({ query: (p) => ({ url: "/admin/providers", ...qs(p) }), providesTags: ["Admin"] }),
    reviewProvider: b.mutation({
      query: ({ id, ...body }) => ({ url: `/admin/providers/${id}/verification`, method: "PATCH", body }),
      invalidatesTags: ["Admin", "Provider", "Service"],
    }),
    getAdminServices: b.query({ query: (p) => ({ url: "/admin/services", ...qs(p) }), providesTags: ["Admin"] }),
    setServiceActive: b.mutation({
      query: ({ id, isActive }) => ({ url: `/admin/services/${id}/active`, method: "PATCH", body: { isActive } }),
      invalidatesTags: ["Admin", "Service", "Provider"],
    }),
    getAdminBookings: b.query({ query: (p) => ({ url: "/admin/bookings", ...qs(p) }), providesTags: ["Admin", "Booking"] }),
    createCategory: b.mutation({
      query: (body) => ({ url: "/categories", method: "POST", body }),
      invalidatesTags: ["Category"],
    }),
    updateCategory: b.mutation({
      query: ({ id, ...body }) => ({ url: `/categories/${id}`, method: "PUT", body }),
      invalidatesTags: ["Category"],
    }),
  }),
});

export const {
  useLoginMutation, useRegisterMutation, useGetMetaQuery, useGetCategoriesQuery,
  useGetProvidersQuery, useGetProviderQuery, useSearchServicesQuery,
  useGetMyProfileQuery, useSaveMyProfileMutation, useUploadDocumentsMutation, useDeleteDocumentMutation,
  useGetMyServicesQuery, useCreateServiceMutation, useUpdateServiceMutation, useDeleteServiceMutation,
  useCreateBookingMutation, useGetMyBookingsQuery, useGetProviderBookingsQuery, useUpdateBookingStatusMutation,
  useCreateReviewMutation,
  useGetAdminStatsQuery, useGetAdminUsersQuery, useSetUserActiveMutation, useGetAdminProvidersQuery,
  useReviewProviderMutation, useGetAdminServicesQuery, useSetServiceActiveMutation,
  useGetAdminBookingsQuery, useCreateCategoryMutation, useUpdateCategoryMutation,
} = api;

// Private documents need the auth header, so download as a blob and open it.
export const openDocument = async (filename, token) => {
  const res = await fetch(`${API_URL}/providers/documents/${filename}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error("Could not open document");
  const url = URL.createObjectURL(await res.blob());
  window.open(url, "_blank");
};
