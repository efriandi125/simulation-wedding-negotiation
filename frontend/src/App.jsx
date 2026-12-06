import { useEffect, useState, useCallback } from "react";
import VenueCalendar from "./components/VenueCalendar";

const API_URL = "http://127.0.0.1:8000/api";

const formatRupiah = (amount) => {
  if (amount == null) return "-";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatDateTime = (isoString) => {
  if (!isoString) return "-";
  return new Date(isoString).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default function App() {
  // State Autentikasi
  const [token, setToken] = useState(() => localStorage.getItem("lithangs_token"));
  const [user, setUser] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login"); // "login" | "register"
  const [authError, setAuthError] = useState("");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: "customer",
    bank_code: "BCA",
    bank_account_number: "",
    bank_account_name: "",
  });

  // State Tema (Light / Dark Mode)
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("lithangs_theme") === "dark"
  );

  // State Aplikasi
  const [activeTab, setActiveTab] = useState("venues"); // "venues" | "negotiations" | "payments" | "transactions" | "report"
  const [venues, setVenues] = useState([]);
  const [availableLocations, setAvailableLocations] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [bookings, setBookings] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [transactionFilter, setTransactionFilter] = useState("ALL"); // "ALL" | "APPROVED" | "REJECTED"
  const [vendorReport, setVendorReport] = useState(null);
  const [selectedVenue, setSelectedVenue] = useState(null);
  const [calendarVenue, setCalendarVenue] = useState(null);
  const [calendarPickedDate, setCalendarPickedDate] = useState("");
  const [selectedBookingId, setSelectedBookingId] = useState(null);
  const [selectedPaymentBookingId, setSelectedPaymentBookingId] = useState(null);
  const [venueModalOpen, setVenueModalOpen] = useState(false);
  const [editingVenue, setEditingVenue] = useState(null);
  const [editVenueForm, setEditVenueForm] = useState({
    name: "",
    location: "",
    capacity: 300,
    base_price: 50000000,
    description: "",
    image_url: "",
    is_active: true,
  });
  const [confirmDeleteVenueId, setConfirmDeleteVenueId] = useState(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileForm, setProfileForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    bank_code: "BCA",
    bank_account_number: "",
    bank_account_name: "",
  });
  const [paymentType, setPaymentType] = useState("DP"); // "DP" | "FULL" | "SETTLEMENT"
  const [dpPercentage, setDpPercentage] = useState(30);
  const [paymentDescription, setPaymentDescription] = useState("");
  const [isSendingPayment, setIsSendingPayment] = useState(false);
  const [confirmCancelPaymentId, setConfirmCancelPaymentId] = useState(null);
  const [confirmCancelNegotiationId, setConfirmCancelNegotiationId] = useState(null);
  const [isCancellingPayment, setIsCancellingPayment] = useState(false);
  const [paymentFeedback, setPaymentFeedback] = useState(null);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  // State Form Booking Awal
  const [bookingForm, setBookingForm] = useState({
    customer_phone: "",
    event_date: "",
    guest_count: 200,
    offered_price: "",
    message: "",
  });

  // State Form Tambah Venue (Khusus Vendor)
  const [newVenueForm, setNewVenueForm] = useState({
    name: "",
    location: "",
    capacity: 300,
    base_price: 50000000,
    description: "",
    image_url:
      "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=900&q=80",
  });

  // State Form Chat & Counter-Offer
  const [chatForm, setChatForm] = useState({
    message: "",
    offered_price: "",
  });

  const handleLogout = useCallback(() => {
    localStorage.removeItem("lithangs_token");
    setToken(null);
    setUser(null);
    setBookings([]);
    setTransactions([]);
    setVendorReport(null);
    setSelectedBookingId(null);
    setSelectedPaymentBookingId(null);
    setPaymentFeedback(null);
    setActiveTab("venues");
  }, []);

  const authHeaders = useCallback(
    () => ({
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }),
    [token]
  );

  // Ambil daftar venue (publik & milik vendor termasuk nonaktif bila login vendor)
  const fetchVenues = useCallback(
    async (location = "", search = "") => {
      try {
        const trimmedLocation = location.trim();
        const trimmedSearch = search.trim();
        const params = new URLSearchParams();
        if (trimmedLocation) params.set("location", trimmedLocation);
        if (trimmedSearch) params.set("search", trimmedSearch);
        const query = params.toString() ? `?${params.toString()}` : "";

        const res = await fetch(`${API_URL}/venues${query}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json();
        const safeVenues = Array.isArray(data) ? data : [];
        setVenues(safeVenues);
        if (!trimmedLocation && !trimmedSearch) {
          const uniqueLocations = Array.from(
            new Set(safeVenues.map((v) => v.location).filter(Boolean))
          ).sort((a, b) => a.localeCompare(b, "id"));
          setAvailableLocations(uniqueLocations);
        }
      } catch {
        setErrorMsg("Gagal terhubung ke server FastAPI di port 8000.");
      }
    },
    [token]
  );

  // Ambil daftar booking, riwayat transaksi, & laporan pemasukan vendor
  const fetchBookings = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/bookings`, {
        headers: authHeaders(),
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      const data = await res.json();
      const safeBookings = Array.isArray(data) ? data : [];
      setBookings(safeBookings);
      setSelectedBookingId((prev) =>
        safeBookings.some((b) => b.id === prev) ? prev : safeBookings[0]?.id ?? null
      );
      const unpaidApprovedOnly = safeBookings.filter(
        (b) => b.status === "APPROVED" && b.payment_status !== "PAID"
      );
      setSelectedPaymentBookingId((prev) =>
        unpaidApprovedOnly.some((b) => b.id === prev)
          ? prev
          : unpaidApprovedOnly[0]?.id ?? null
      );

      // Ambil pencatatan transaksi (APPROVED, REJECTED, CANCELLED)
      try {
        const trxRes = await fetch(`${API_URL}/bookings/transactions`, {
          headers: authHeaders(),
        });
        if (trxRes.ok) {
          const trxData = await trxRes.json();
          setTransactions(Array.isArray(trxData) ? trxData : []);
        } else {
          setTransactions(
            safeBookings.filter((b) =>
              ["APPROVED", "REJECTED", "CANCELLED"].includes(b.status)
            )
          );
        }
      } catch {
        setTransactions(
          safeBookings.filter((b) =>
            ["APPROVED", "REJECTED", "CANCELLED"].includes(b.status)
          )
        );
      }

      // Ambil laporan pemasukan khusus vendor
      if (user?.role === "vendor") {
        try {
          const repRes = await fetch(`${API_URL}/bookings/vendor-report`, {
            headers: authHeaders(),
          });
          if (repRes.ok) {
            const repData = await repRes.json();
            setVendorReport(repData);
          } else {
            setVendorReport(null);
          }
        } catch {
          setVendorReport(null);
        }
      }
    } catch {
      setErrorMsg("Gagal memuat data negosiasi.");
    }
  }, [token, user, authHeaders, handleLogout]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
      localStorage.setItem("lithangs_theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("lithangs_theme", "light");
    }
  }, [darkMode]);

  useEffect(() => {
    fetchVenues(selectedLocation, searchQuery);
  }, [fetchVenues, selectedLocation, searchQuery]);

  // Verifikasi token tersimpan saat pertama kali dimuat
  useEffect(() => {
    const loadSession = async () => {
      if (!token) {
        setUser(null);
        return;
      }
      try {
        const res = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          handleLogout();
          return;
        }
        const userData = await res.json();
        setUser(userData);
      } catch {
        setErrorMsg("Gagal memverifikasi sesi login.");
      }
    };
    loadSession();
  }, [token, handleLogout]);

  useEffect(() => {
    if (user) {
      fetchBookings();
    }
  }, [user, fetchBookings]);

  // --- Handler Auth ---
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");

    const endpoint = authMode === "login" ? "/auth/login" : "/auth/register";
    const body =
      authMode === "login"
        ? { email: authForm.email, password: authForm.password }
        : authForm;

    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Autentikasi gagal");

      localStorage.setItem("lithangs_token", data.access_token);
      setToken(data.access_token);
      setUser(data.user);
      setActiveTab("venues");
      setAuthModalOpen(false);
      setAuthForm({
        name: "",
        email: "",
        phone: "",
        password: "",
        role: "customer",
        bank_code: "BCA",
        bank_account_number: "",
        bank_account_name: "",
      });
    } catch (err) {
      setAuthError(err.message);
    }
  };

  // --- Handler Edit Profil (Customer & Vendor) ---
  const openProfileModal = () => {
    if (!user) return;
    setProfileError("");
    setProfileSuccess("");
    setProfileForm({
      name: user.name || "",
      email: user.email || "",
      phone: user.phone || "",
      password: "",
      bank_code: user.bank_code || "BCA",
      bank_account_number: user.bank_account_number || "",
      bank_account_name: user.bank_account_name || user.name || "",
    });
    setProfileModalOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess("");
    setProfileSaving(true);
    try {
      const payload = {
        name: profileForm.name,
        email: profileForm.email,
        phone: profileForm.phone,
        password: profileForm.password ? profileForm.password : null,
        bank_code: profileForm.bank_code,
        bank_account_number: profileForm.bank_account_number,
        bank_account_name: profileForm.bank_account_name,
      };
      const res = await fetch(`${API_URL}/auth/profile`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        const detail = Array.isArray(data.detail)
          ? data.detail.map((d) => d.msg).join("; ")
          : data.detail || "Gagal memperbarui profil";
        throw new Error(detail);
      }
      setUser(data);
      setProfileForm((prev) => ({ ...prev, password: "" }));
      setProfileSuccess(
        user.role === "vendor"
          ? "Profil, akun, & rekening vendor berhasil disimpan!"
          : "Profil akun berhasil diperbarui!"
      );
      await fetchVenues(selectedLocation, searchQuery);
      await fetchBookings();
      setTimeout(() => {
        setProfileModalOpen(false);
        setProfileSuccess("");
      }, 900);
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setProfileSaving(false);
    }
  };

  // --- Handler Tambah, Edit, Nonaktifkan, & Hapus Venue (Vendor) ---
  const handleCreateVenue = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    try {
      const res = await fetch(`${API_URL}/venues`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          ...newVenueForm,
          capacity: Number(newVenueForm.capacity),
          base_price: Number(newVenueForm.base_price),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Gagal menambahkan venue");

      setVenueModalOpen(false);
      setNewVenueForm({
        name: "",
        location: "",
        capacity: 300,
        base_price: 50000000,
        description: "",
        image_url:
          "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=900&q=80",
      });
      setSelectedLocation("");
      setSearchQuery("");
      await fetchVenues("", "");
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const openEditVenueModal = (venue) => {
    setErrorMsg("");
    setEditingVenue(venue);
    setEditVenueForm({
      name: venue.name || "",
      location: venue.location || "",
      capacity: venue.capacity || 300,
      base_price: venue.base_price || 50000000,
      description: venue.description || "",
      image_url: venue.image_url || "",
      is_active: venue.is_active !== false,
    });
  };

  const handleUpdateVenue = async (e) => {
    e.preventDefault();
    if (!editingVenue) return;
    setErrorMsg("");
    try {
      const res = await fetch(`${API_URL}/venues/${editingVenue.id}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          ...editVenueForm,
          capacity: Number(editVenueForm.capacity),
          base_price: Number(editVenueForm.base_price),
          is_active: Boolean(editVenueForm.is_active),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Gagal memperbarui venue");

      setEditingVenue(null);
      await fetchVenues(selectedLocation, searchQuery);
      await fetchBookings();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleToggleVenueStatus = async (venue) => {
    setErrorMsg("");
    try {
      const res = await fetch(`${API_URL}/venues/${venue.id}/status`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ is_active: !venue.is_active }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Gagal mengubah status venue");
      await fetchVenues(selectedLocation, searchQuery);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleDeleteVenue = async (venueId) => {
    setErrorMsg("");
    try {
      const res = await fetch(`${API_URL}/venues/${venueId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Gagal menghapus venue");
      }
      setConfirmDeleteVenueId(null);
      await fetchVenues(selectedLocation, searchQuery);
      await fetchBookings();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  // --- Handler Booking & Negosiasi ---
  const openBookingModal = (venue, preselectedDate = "") => {
    if (!user) {
      setAuthMode("login");
      setAuthModalOpen(true);
      return;
    }
    setSelectedVenue(venue);
    setBookingForm({
      customer_phone: user.phone || "",
      event_date: preselectedDate,
      guest_count: Math.min(200, venue.capacity),
      offered_price: Math.round(venue.base_price * 0.9),
      message: `Halo ${venue.owner_name}, saya tertarik memesan ${venue.name}. Apakah bisa negosiasi di harga tersebut?`,
    });
  };

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    try {
      const res = await fetch(`${API_URL}/bookings`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          venue_id: selectedVenue.id,
          customer_phone: bookingForm.customer_phone,
          event_date: bookingForm.event_date,
          guest_count: Number(bookingForm.guest_count),
          offered_price: Number(bookingForm.offered_price),
          message: bookingForm.message,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Gagal membuat pemesanan");

      setSelectedVenue(null);
      await fetchBookings();
      setSelectedBookingId(data.id);
      setActiveTab("negotiations");
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const selectedBooking = bookings.find((b) => b.id === selectedBookingId);

  const handleSendNegotiation = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;
    setErrorMsg("");

    try {
      const res = await fetch(`${API_URL}/bookings/${selectedBooking.id}/negotiate`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          message: chatForm.message,
          offered_price: chatForm.offered_price ? Number(chatForm.offered_price) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Gagal mengirim negosiasi");

      setChatForm({ message: "", offered_price: "" });
      await fetchBookings();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleDecision = async (action) => {
    if (!selectedBooking) return;
    setErrorMsg("");

    try {
      const res = await fetch(`${API_URL}/bookings/${selectedBooking.id}/${action}`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Gagal memproses keputusan");
      await fetchBookings();
      if (action === "approve") {
        setSelectedPaymentBookingId(data.id);
      }
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const unpaidApprovedBookings = bookings.filter(
    (b) => b.status === "APPROVED" && b.payment_status !== "PAID"
  );
  const unpaidApprovedCount = unpaidApprovedBookings.length;
  const selectedPaymentBooking =
    unpaidApprovedBookings.find((b) => b.id === selectedPaymentBookingId) ||
    unpaidApprovedBookings[0] ||
    null;

  useEffect(() => {
    if (!selectedPaymentBooking) {
      setPaymentDescription("");
      return;
    }
    const isDpAlreadyPaid =
      selectedPaymentBooking.payment_status === "DP_PAID" ||
      (selectedPaymentBooking.paid_amount || 0) > 0;

    if (isDpAlreadyPaid) {
      setPaymentType("SETTLEMENT");
      setPaymentDescription(
        `Pelunasan sisa pembayaran booking ${selectedPaymentBooking.venue?.name || "Venue"} (${selectedPaymentBooking.event_date}) - ${selectedPaymentBooking.customer_name}`
      );
    } else {
      setPaymentType("DP");
      setDpPercentage(30);
      setPaymentDescription(
        `Pembayaran DP 30% booking ${selectedPaymentBooking.venue?.name || "Venue"} (${selectedPaymentBooking.event_date}) - ${selectedPaymentBooking.customer_name}`
      );
    }
  }, [selectedPaymentBooking?.id, selectedPaymentBooking?.payment_status]);

  const handlePaymentSchemeChange = (nextType, nextDpPct = dpPercentage) => {
    setPaymentType(nextType);
    setDpPercentage(nextDpPct);
    if (!selectedPaymentBooking) return;
    const baseInfo = `booking ${selectedPaymentBooking.venue?.name || "Venue"} (${selectedPaymentBooking.event_date}) - ${selectedPaymentBooking.customer_name}`;
    if (nextType === "DP") {
      setPaymentDescription(`Pembayaran DP ${nextDpPct}% ${baseInfo}`);
    } else if (nextType === "FULL") {
      setPaymentDescription(`Pembayaran Lunas 100% ${baseInfo}`);
    } else {
      setPaymentDescription(`Pelunasan sisa pembayaran ${baseInfo}`);
    }
  };

  const openPaymentMenuForBooking = (booking) => {
    if (!booking) return;
    setSelectedPaymentBookingId(booking.id);
    setConfirmCancelPaymentId(null);
    setPaymentFeedback(null);
    setActiveTab("payments");
  };

  const hasPaidInvoice = (b) =>
    Boolean(
      b &&
        b.status === "APPROVED" &&
        (b.payment_status === "DP_PAID" ||
          b.payment_status === "PAID" ||
          (b.paid_amount || 0) > 0)
    );

  const handleDownloadInvoice = async (bookingId) => {
    if (!bookingId || !token) return;
    setErrorMsg("");
    setDownloadingInvoiceId(bookingId);
    try {
      const res = await fetch(`${API_URL}/bookings/${bookingId}/invoice`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Gagal mengunduh Invoice PDF");
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") || "";
      const match = disposition.match(/filename="?([^"]+)"?/i);
      const filename =
        match?.[1] || `Invoice-Lithangs-${String(bookingId).padStart(4, "0")}.pdf`;

      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
    } catch (err) {
      setErrorMsg(err.message || "Gagal mengunduh Invoice PDF");
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  const handleCancelApprovedFromNegotiation = async (bookingId) => {
    if (!bookingId) return;
    setErrorMsg("");
    setIsCancellingPayment(true);
    try {
      const res = await fetch(`${API_URL}/bookings/${bookingId}/cancel-payment`, {
        method: "POST",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Gagal membatalkan pengajuan");
      }
      setConfirmCancelNegotiationId(null);
      await Promise.all([
        fetchBookings(),
        fetchVenues(selectedLocation, searchQuery),
      ]);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsCancellingPayment(false);
    }
  };

  const handleCancelApprovedPayment = async () => {
    if (!selectedPaymentBooking) return;
    setErrorMsg("");
    setPaymentFeedback(null);
    setIsCancellingPayment(true);
    try {
      const bookingLabel = `#LITHANGS-${String(selectedPaymentBooking.id).padStart(4, "0")} (${selectedPaymentBooking.venue?.name || "Venue"})`;
      const res = await fetch(
        `${API_URL}/bookings/${selectedPaymentBooking.id}/cancel-payment`,
        {
          method: "POST",
          headers: authHeaders(),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Gagal membatalkan pengajuan pembayaran");
      }
      setConfirmCancelPaymentId(null);
      setPaymentFeedback({
        ok: true,
        isCancelled: true,
        httpStatus: 200,
        code: "BOOKING_CANCELLED",
        message: `Pengajuan ${bookingLabel} telah dibatalkan dan dipindahkan ke Daftar Transaksi (Ditolak / Batal).`,
      });
      await Promise.all([
        fetchBookings(),
        fetchVenues(selectedLocation, searchQuery),
      ]);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsCancellingPayment(false);
    }
  };

  const handleSendPayment = async (e) => {
    e.preventDefault();
    if (!selectedPaymentBooking) return;
    setErrorMsg("");
    setPaymentFeedback(null);
    setIsSendingPayment(true);

    const isDpAlreadyPaid =
      selectedPaymentBooking.payment_status === "DP_PAID" ||
      (selectedPaymentBooking.paid_amount || 0) > 0;
    const effectiveType = isDpAlreadyPaid ? "SETTLEMENT" : paymentType;

    try {
      const res = await fetch(
        `${API_URL}/bookings/${selectedPaymentBooking.id}/pay`,
        {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            payment_type: effectiveType,
            dp_percentage: Number(dpPercentage) || 30,
            description: paymentDescription.trim(),
          }),
        }
      );
      const data = await res.json();

      // Jika respons terstruktur dari Mock Payment Gateway (200 / 404 / 422)
      if (data && typeof data === "object" && "code" in data && "message" in data) {
        setPaymentFeedback({
          bookingId: selectedPaymentBooking.id,
          ok: res.ok && data.status === "success",
          httpStatus: data.gateway_http_status || res.status,
          code: data.code,
          message: data.message,
          paymentType: data.payment_type || effectiveType,
          transactionId: data.transaction_id,
          accountNumber: data.account_number,
          bankCode: data.bank_code,
          amount: data.amount,
          paidAmount: data.paid_amount,
          remainingAmount: data.remaining_amount,
          description: data.description,
        });
        await Promise.all([
          fetchBookings(),
          fetchVenues(selectedLocation, searchQuery),
        ]);
        return;
      }

      if (!res.ok) {
        const detail = Array.isArray(data?.detail)
          ? data.detail.map((d) => d.msg).join("; ")
          : data?.detail || "Gagal mengirim pembayaran ke Mock Payment Gateway";
        throw new Error(detail);
      }
    } catch (err) {
      setPaymentFeedback({
        ok: false,
        httpStatus: 503,
        code: "GATEWAY_ERROR",
        message: err.message || "Gagal menghubungi Mock Payment Gateway",
      });
    } finally {
      setIsSendingPayment(false);
    }
  };

  const canApprove =
    user &&
    selectedBooking &&
    selectedBooking.status === "NEGOTIATING" &&
    selectedBooking.last_offer_by !== user.role;

  const hasActiveFilter = Boolean(selectedLocation.trim() || searchQuery.trim());

  const filteredVenues = venues.filter((venue) => {
    const matchesLocation =
      !selectedLocation.trim() ||
      venue.location.toLowerCase().includes(selectedLocation.trim().toLowerCase());
    const matchesName =
      !searchQuery.trim() ||
      venue.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
    return matchesLocation && matchesName;
  });

  // Data pencatatan transaksi selesai (APPROVED / REJECTED / CANCELLED)
  const recordedTransactions =
    transactions.length > 0
      ? transactions
      : bookings.filter((b) => ["APPROVED", "REJECTED", "CANCELLED"].includes(b.status));

  const approvedTransactionsAll = recordedTransactions.filter((b) => b.status === "APPROVED");
  const rejectedTransactionsAll = recordedTransactions.filter((b) =>
    ["REJECTED", "CANCELLED"].includes(b.status)
  );

  const displayedTransactions = recordedTransactions.filter((b) => {
    if (transactionFilter === "APPROVED") return b.status === "APPROVED";
    if (transactionFilter === "REJECTED")
      return b.status === "REJECTED" || b.status === "CANCELLED";
    return true;
  });

  // Data laporan pemasukan vendor (dari endpoint backend atau fallback lokal)
  const computedVendorReport = (() => {
    if (vendorReport) return vendorReport;
    const ownVenues = venues.filter((v) => v.owner_id === user?.id);
    const approvedList = bookings.filter((b) => b.status === "APPROVED");
    const rejectedList = bookings.filter((b) =>
      ["REJECTED", "CANCELLED"].includes(b.status)
    );
    const negotiatingList = bookings.filter((b) => b.status === "NEGOTIATING");
    const totalIncome = approvedList.reduce(
      (acc, b) => acc + (b.final_price ?? b.current_offer_price ?? 0),
      0
    );
    const venueSummaries = ownVenues.map((v) => {
      const vBookings = bookings.filter((b) => b.venue_id === v.id);
      const vApproved = vBookings.filter((b) => b.status === "APPROVED");
      const vRejected = vBookings.filter((b) =>
        ["REJECTED", "CANCELLED"].includes(b.status)
      );
      return {
        venue_id: v.id,
        venue_name: v.name,
        location: v.location,
        approved_count: vApproved.length,
        rejected_count: vRejected.length,
        approved_income: vApproved.reduce(
          (acc, b) => acc + (b.final_price ?? b.current_offer_price ?? 0),
          0
        ),
      };
    });
    return {
      total_approved_income: totalIncome,
      approved_count: approvedList.length,
      rejected_count: rejectedList.length,
      negotiating_count: negotiatingList.length,
      venue_summaries: venueSummaries,
      approved_transactions: approvedList,
    };
  })();

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-200">
      {/* Header */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-20 transition-colors duration-200">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab("venues")}
            className="text-left cursor-pointer group"
          >
            <span className="text-xl font-extrabold tracking-tight text-blue-600 dark:text-blue-400 group-hover:opacity-90 transition">
              Lithangs
            </span>
            <span className="hidden sm:inline-block ml-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              Wedding Venue &amp; Negotiation
            </span>
          </button>
          {/* Toggle Dark Mode, Navigasi Negosiasi & Info User / Login */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label="Toggle Dark Mode"
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition flex items-center gap-1.5 cursor-pointer"
            >
              {darkMode ? (
                <>
                  <svg className="w-4 h-4 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Light Mode
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                  </svg>
                  Dark Mode
                </>
              )}
            </button>

            {user && (
              <>
                <button
                  onClick={() =>
                    setActiveTab((prev) => (prev === "negotiations" ? "venues" : "negotiations"))
                  }
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${
                    activeTab === "negotiations"
                      ? "bg-blue-600 hover:bg-blue-700 text-white"
                      : "text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 border border-blue-200 dark:border-slate-700"
                  }`}
                >
                  {user.role === "vendor" ? "Negosiasi Masuk" : "Pengajuan Saya"}
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full ${
                      activeTab === "negotiations"
                        ? "bg-white/20 text-white"
                        : "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
                    }`}
                  >
                    {bookings.length}
                  </span>
                </button>

                {user.role === "customer" && unpaidApprovedCount > 0 && (
                  <button
                    onClick={() =>
                      setActiveTab((prev) => (prev === "payments" ? "venues" : "payments"))
                    }
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${
                      activeTab === "payments"
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-300 dark:border-emerald-800"
                    }`}
                  >
                    Menu Pembayaran
                    <span
                      className={`px-2 py-0.5 text-xs rounded-full ${
                        activeTab === "payments"
                          ? "bg-white/20 text-white"
                          : "bg-emerald-200 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
                      }`}
                    >
                      {unpaidApprovedCount}
                    </span>
                  </button>
                )}

                <button
                  onClick={() =>
                    setActiveTab((prev) => (prev === "transactions" ? "venues" : "transactions"))
                  }
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${
                    activeTab === "transactions"
                      ? "bg-blue-600 hover:bg-blue-700 text-white"
                      : "text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 border border-blue-200 dark:border-slate-700"
                  }`}
                >
                  Daftar Transaksi
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full ${
                      activeTab === "transactions"
                        ? "bg-white/20 text-white"
                        : "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
                    }`}
                  >
                    {recordedTransactions.length}
                  </span>
                </button>

                {user.role === "vendor" && (
                  <button
                    onClick={() =>
                      setActiveTab((prev) => (prev === "report" ? "venues" : "report"))
                    }
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${
                      activeTab === "report"
                        ? "bg-blue-600 hover:bg-blue-700 text-white"
                        : "text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 border border-blue-200 dark:border-slate-700"
                    }`}
                  >
                    Laporan Transaksi
                  </button>
                )}

                <button
                  type="button"
                  onClick={openProfileModal}
                  className="px-3.5 py-2 rounded-lg text-sm font-medium transition text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700"
                >
                  Edit Profil
                </button>
              </>
            )}
            {user ? (
              <>
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {user.name}
                  </p>
                  <span
                    className={`inline-block text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                      user.role === "vendor"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
                        : "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
                    }`}
                  >
                    {user.role === "vendor" ? "Pemilik Venue" : "Calon Pengantin"}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError("");
                    setAuthModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition"
                >
                  Masuk
                </button>
                <button
                  onClick={() => {
                    setAuthMode("register");
                    setAuthError("");
                    setAuthModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition"
                >
                  Daftar
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {errorMsg && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm flex justify-between">
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg("")} className="font-bold">
              ×
            </button>
          </div>
        )}

        {/* SEMUA VENUE & FILTER LOKASI */}
        {activeTab === "venues" && (
          <div>
            {user?.role === "vendor" && (
              <div className="mb-6 flex flex-wrap justify-between items-center gap-4 bg-blue-50 dark:bg-slate-900 border border-blue-200 dark:border-slate-800 p-4 rounded-2xl">
                <div>
                  <p className="font-bold text-blue-900 dark:text-blue-300 text-sm">
                    Panel Pemilik Venue
                  </p>
                  <p className="text-xs text-blue-700 dark:text-slate-400">
                    Anda dapat mendaftarkan venue baru dan memantau penawaran harga di menu Negosiasi Masuk.
                  </p>
                  <p className="text-xs mt-1.5 font-medium text-slate-700 dark:text-slate-300">
                    Rekening Penerima Pembayaran:{" "}
                    {user.bank_account_number ? (
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {user.bank_code || "BANK"} • {user.bank_account_number} (a.n.{" "}
                        {user.bank_account_name || user.name})
                      </span>
                    ) : (
                      <span className="font-bold text-amber-600 dark:text-amber-400">
                        Belum dipasang — silakan atur di Profil Vendor
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={openProfileModal}
                    className="px-4 py-2 rounded-xl border border-blue-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-100/50 dark:hover:bg-slate-700 text-blue-700 dark:text-blue-300 text-sm font-semibold transition"
                  >
                    Atur Profil & Rekening
                  </button>
                  <button
                    onClick={() => setVenueModalOpen(true)}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition"
                  >
                    + Tambah Venue
                  </button>
                </div>
              </div>
            )}

            {/* Filter Lokasi & Pencarian Nama Tempat */}
            <div className="mb-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
              <div>
                <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
                  Pilihan Wedding Venue
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Menampilkan {filteredVenues.length} venue
                  {selectedLocation ? ` di ${selectedLocation}` : " dari semua lokasi"}
                  {searchQuery.trim() ? ` dengan kata kunci "${searchQuery.trim()}"` : ""}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <select
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  aria-label="Filter berdasarkan lokasi"
                  className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="">Semua Lokasi</option>
                  {availableLocations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  placeholder="Cari nama tempat / venue..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400 focus:outline-none focus:border-blue-500 sm:w-60"
                />

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLocation("");
                      setSearchQuery("");
                    }}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {filteredVenues.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Tidak ditemukan venue yang sesuai dengan filter atau pencarian saat ini.
                </p>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLocation("");
                      setSearchQuery("");
                    }}
                    className="mt-3 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
                  >
                    Tampilkan Semua Venue
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {filteredVenues.map((venue) => {
                  const isOwnVenue = user?.role === "vendor" && venue.owner_id === user.id;
                  const isInactive = venue.is_active === false;
                  const lockedCount = new Set([
                    ...(venue.booked_dates || []),
                    ...(venue.pending_dates || []),
                  ]).size;
                  return (
                    <div
                      key={venue.id}
                      className={`bg-white dark:bg-slate-900 rounded-2xl shadow-sm border overflow-hidden flex flex-col transition ${
                        isInactive
                          ? "border-amber-300 dark:border-amber-800/80 opacity-85"
                          : "border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <div className="relative">
                        <img
                          src={venue.image_url}
                          alt={venue.name}
                          className={`h-48 w-full object-cover ${
                            isInactive ? "grayscale-[45%]" : ""
                          }`}
                        />
                        <div className="absolute top-3 left-3 right-3 flex justify-between items-start gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold shadow ${
                              isInactive
                                ? "bg-amber-600 text-white"
                                : "bg-emerald-600/95 text-white"
                            }`}
                          >
                            {isInactive ? "NONAKTIF" : "AKTIF"}
                          </span>
                          {isOwnVenue && (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-600 text-white shadow">
                              Venue Milik Anda
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wide">
                            {venue.location} • Max {venue.capacity} Tamu
                          </span>
                          <h2 className="text-lg font-bold mt-1 text-slate-900 dark:text-slate-100">
                            {venue.name}
                          </h2>
                          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                            {venue.description}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              PIC:{" "}
                              <span className="font-medium text-slate-700 dark:text-slate-200">
                                {venue.owner_name}
                              </span>
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setCalendarVenue(venue);
                                setCalendarPickedDate("");
                              }}
                              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              📅 Cek Kalender{lockedCount > 0 ? ` (${lockedCount} terkunci)` : ""}
                            </button>
                          </div>
                        </div>

                        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                          <div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Harga Awal (Bisa Nego)
                            </p>
                            <p className="text-xl font-bold text-slate-900 dark:text-white">
                              {formatRupiah(venue.base_price)}
                            </p>
                          </div>

                          {!user ? (
                            <button
                              onClick={() => openBookingModal(venue)}
                              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition"
                            >
                              Masuk untuk Kontak & Nego
                            </button>
                          ) : user.role === "customer" ? (
                            <button
                              onClick={() => openBookingModal(venue)}
                              disabled={isInactive}
                              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-semibold transition"
                            >
                              Kontak & Ajukan Harga
                            </button>
                          ) : isOwnVenue ? (
                            <div className="space-y-2 pt-1">
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditVenueModal(venue)}
                                  className="py-2 px-3 rounded-xl border border-blue-300 dark:border-slate-700 bg-blue-50 dark:bg-slate-800 hover:bg-blue-100 dark:hover:bg-slate-700 text-blue-700 dark:text-blue-300 text-xs font-bold transition"
                                >
                                  Edit Venue
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleVenueStatus(venue)}
                                  className={`py-2 px-3 rounded-xl text-xs font-bold transition ${
                                    isInactive
                                      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                                      : "border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-800 dark:text-amber-300"
                                  }`}
                                >
                                  {isInactive ? "Aktifkan" : "Nonaktifkan"}
                                </button>
                              </div>

                              {confirmDeleteVenueId === venue.id ? (
                                <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 space-y-2">
                                  <p className="text-[11px] text-red-700 dark:text-red-300 font-medium">
                                    Hapus venue ini beserta riwayat pengajuannya?
                                  </p>
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteVenue(venue.id)}
                                      className="flex-1 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                                    >
                                      Ya, Hapus
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteVenueId(null)}
                                      className="flex-1 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteVenueId(venue.id)}
                                  className="w-full py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold transition"
                                >
                                  Hapus Venue
                                </button>
                              )}
                            </div>
                          ) : (
                            <button
                              disabled
                              className="w-full py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-sm font-medium cursor-not-allowed"
                            >
                              Khusus Calon Pengantin
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* DASHBOARD NEGOSIASI & APPROVAL */}
        {activeTab === "negotiations" && user && (
          <div>
            <div className="mb-4">
              <button
                type="button"
                onClick={() => setActiveTab("venues")}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white shadow-sm inline-flex items-center gap-1 transition"
              >
                ← Kembali ke Semua Venue
              </button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Sidebar Daftar Pengajuan */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 h-fit">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm text-slate-700 dark:text-slate-200 uppercase tracking-wide">
                    {user.role === "vendor" ? "Penawaran Masuk" : "Pengajuan Saya"}
                  </h2>
                  <button
                    onClick={fetchBookings}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs text-white font-medium transition"
                  >
                    Refresh
                  </button>
                </div>
                {bookings.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                    {user.role === "vendor"
                      ? "Belum ada pengajuan negosiasi untuk venue Anda."
                      : "Belum ada pengajuan. Pilih venue untuk memulai negosiasi."}
                  </p>
                ) : (
                  bookings.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => setSelectedBookingId(b.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition ${
                        selectedBookingId === b.id
                          ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/40"
                          : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2">
                        <p className="font-bold text-sm text-slate-800 dark:text-slate-100">
                          {b.venue.name}
                        </p>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                            b.status === "APPROVED"
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
                              : b.status === "REJECTED" || b.status === "CANCELLED"
                              ? "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300"
                              : "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300"
                          }`}
                        >
                          {b.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Pemesan: {b.customer_name} • {b.event_date}
                      </p>
                      <p className="text-sm font-semibold text-blue-700 dark:text-blue-400 mt-1.5">
                        {b.status === "APPROVED"
                          ? `Deal: ${formatRupiah(b.final_price)}`
                          : `Tawaran Terakhir: ${formatRupiah(b.current_offer_price)}`}
                      </p>
                    </button>
                  ))
                )}
              </div>

              {/* Panel Detail & Ruang Negosiasi */}
              <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col min-h-[540px]">
                {!selectedBooking ? (
                  <div className="flex-1 flex items-center justify-center text-slate-400 dark:text-slate-500 text-sm">
                    Pilih salah satu pengajuan di sebelah kiri.
                  </div>
                ) : (
                  <>
                    <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap justify-between items-center gap-4">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                          {selectedBooking.venue.name}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {selectedBooking.customer_name} ({selectedBooking.customer_phone}) • Acara:{" "}
                          {selectedBooking.event_date} • {selectedBooking.guest_count} Tamu
                        </p>
                        <div className="flex flex-wrap gap-4 mt-2 text-sm">
                          <span className="text-slate-500 dark:text-slate-400">
                            Harga Awal: <del>{formatRupiah(selectedBooking.base_price)}</del>
                          </span>
                          <span className="font-bold text-blue-700 dark:text-blue-400">
                            {selectedBooking.status === "APPROVED"
                              ? `Harga Final Disetujui: ${formatRupiah(selectedBooking.final_price)}`
                              : `Harga Penawaran Aktif: ${formatRupiah(
                                  selectedBooking.current_offer_price
                                )} (oleh ${selectedBooking.last_offer_by})`}
                          </span>
                        </div>
                      </div>

                      {selectedBooking.status === "NEGOTIATING" && (
                        <div className="flex items-center gap-2">
                          {canApprove ? (
                            <button
                              onClick={() => handleDecision("approve")}
                              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition"
                            >
                              Approve {formatRupiah(selectedBooking.current_offer_price)}
                            </button>
                          ) : (
                            <span className="text-xs px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                              Menunggu respon{" "}
                              {user.role === "customer" ? "Pemilik Venue" : "Calon Pengantin"}
                            </span>
                          )}
                          <button
                            onClick={() => handleDecision("reject")}
                            className="px-3 py-2 rounded-xl border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-sm font-medium"
                          >
                            {user.role === "customer" ? "Batal" : "Tolak"}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Riwayat Pesan */}
                    <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[360px] bg-slate-50/70 dark:bg-slate-950/50">
                      {selectedBooking.messages.map((m) => {
                        if (m.sender_role === "system") {
                          return (
                            <div
                              key={m.id}
                              className="text-center my-2 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold"
                            >
                              {m.message}
                            </div>
                          );
                        }

                        const isSelf = m.sender_role === user.role;
                        return (
                          <div
                            key={m.id}
                            className={`flex flex-col ${isSelf ? "items-end" : "items-start"}`}
                          >
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                              {m.sender_name} ({m.sender_role})
                            </span>
                            <div
                              className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                                isSelf
                                  ? "bg-blue-600 text-white"
                                  : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                              }`}
                            >
                              {m.offered_price && (
                                <div
                                  className={`text-xs font-bold mb-1.5 px-2.5 py-1 rounded-lg inline-block ${
                                    isSelf
                                      ? "bg-blue-700 text-white"
                                      : "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300"
                                  }`}
                                >
                                  Mengajukan Harga: {formatRupiah(m.offered_price)}
                                </div>
                              )}
                              <p>{m.message}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Input Pesan & Counter-Offer */}
                    {selectedBooking.status === "NEGOTIATING" ? (
                      <form
                        onSubmit={handleSendNegotiation}
                        className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-b-2xl space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="number"
                            placeholder="Harga counter-offer (opsional)"
                            value={chatForm.offered_price}
                            onChange={(e) =>
                              setChatForm({ ...chatForm, offered_price: e.target.value })
                            }
                            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                          />
                          <input
                            type="text"
                            required
                            placeholder="Tulis pesan negosiasi..."
                            value={chatForm.message}
                            onChange={(e) =>
                              setChatForm({ ...chatForm, message: e.target.value })
                            }
                            className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition"
                          >
                            Kirim Pesan / Penawaran
                          </button>
                        </div>
                      </form>
                    ) : selectedBooking.status === "APPROVED" ? (
                      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-b-2xl flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                            Pengajuan Disetujui (Approved) •{" "}
                            {formatRupiah(
                              selectedBooking.final_price ?? selectedBooking.current_offer_price
                            )}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            Status Pembayaran:{" "}
                            {selectedBooking.payment_status === "PAID" ? (
                              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                LUNAS 100% ({selectedBooking.payment_transaction_id}) • Tanggal Terkunci
                              </span>
                            ) : selectedBooking.payment_status === "DP_PAID" ? (
                              <span className="font-bold text-blue-700 dark:text-blue-400">
                                DP DIBAYAR {formatRupiah(selectedBooking.paid_amount)} • Sisa Pelunasan{" "}
                                {formatRupiah(selectedBooking.remaining_amount)} (Tanggal Terkunci)
                              </span>
                            ) : selectedBooking.payment_status === "FAILED" ? (
                              <span className="font-bold text-red-600 dark:text-red-400">
                                GAGAL — {selectedBooking.payment_message || "Silakan kirim ulang"}
                              </span>
                            ) : (
                              <span className="font-semibold text-amber-700 dark:text-amber-400">
                                Menunggu Pembayaran ke Rekening Vendor (
                                {selectedBooking.venue?.owner_bank_code || "BANK"}{" "}
                                {selectedBooking.venue?.owner_account_number || "Belum dipasang"}) •
                                Tanggal Terkunci
                              </span>
                            )}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {hasPaidInvoice(selectedBooking) && (
                            <button
                              type="button"
                              disabled={downloadingInvoiceId === selectedBooking.id}
                              onClick={() => handleDownloadInvoice(selectedBooking.id)}
                              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-sm transition cursor-pointer disabled:opacity-60"
                            >
                              {downloadingInvoiceId === selectedBooking.id
                                ? "Menyiapkan PDF..."
                                : "📄 Unduh Invoice PDF"}
                            </button>
                          )}
                          {selectedBooking.payment_status !== "PAID" &&
                            (confirmCancelNegotiationId === selectedBooking.id ? (
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800">
                                <span className="text-[11px] font-semibold text-red-700 dark:text-red-300">
                                  Batal & buka tanggal?
                                </span>
                                <button
                                  type="button"
                                  disabled={isCancellingPayment}
                                  onClick={() =>
                                    handleCancelApprovedFromNegotiation(selectedBooking.id)
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                                >
                                  {isCancellingPayment ? "..." : "Ya"}
                                </button>
                                <button
                                  type="button"
                                  disabled={isCancellingPayment}
                                  onClick={() => setConfirmCancelNegotiationId(null)}
                                  className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                                >
                                  Tidak
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelNegotiationId(selectedBooking.id)}
                                className="px-3.5 py-2 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 text-red-600 dark:text-red-400 text-xs font-semibold transition cursor-pointer"
                              >
                                Batalkan Pengajuan
                              </button>
                            ))}
                          {user.role === "customer" &&
                            selectedBooking.payment_status !== "PAID" && (
                              <button
                                type="button"
                                onClick={() => openPaymentMenuForBooking(selectedBooking)}
                                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition"
                              >
                                {selectedBooking.payment_status === "DP_PAID"
                                  ? "Lunasi Sisa Tagihan →"
                                  : "Buka Menu Pembayaran →"}
                              </button>
                            )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500 dark:text-slate-400">
                        Negosiasi telah selesai dengan status{" "}
                        <span className="font-bold">{selectedBooking.status}</span>.
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MENU PEMBAYARAN PENGAJUAN APPROVED & BELUM BAYAR — KHUSUS CALON PENGANTIN */}
        {activeTab === "payments" && user?.role === "customer" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("venues")}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white shadow-sm inline-flex items-center gap-1 transition"
              >
                ← Kembali ke Semua Venue
              </button>
              <button
                type="button"
                onClick={fetchBookings}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition"
              >
                Refresh Status Pembayaran
              </button>
            </div>

            {/* Notifikasi Hasil Pengiriman ke Mock Payment Gateway / Pembatalan */}
            {paymentFeedback && (
              <div
                className={`p-4 rounded-2xl border text-sm space-y-1 ${
                  paymentFeedback.isCancelled
                    ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200"
                    : paymentFeedback.ok
                    ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                    : "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold">
                    {paymentFeedback.isCancelled
                      ? "Pembayaran & Pengajuan Dibatalkan"
                      : paymentFeedback.ok
                      ? paymentFeedback.paymentType === "DP"
                        ? `Pembayaran DP Berhasil (${formatRupiah(paymentFeedback.amount)}) — Tanggal Acara Terkunci!`
                        : `Pembayaran Lunas Berhasil (${formatRupiah(paymentFeedback.amount)})!`
                      : `Pembayaran Gagal (${paymentFeedback.code})`}
                  </p>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/70 dark:bg-slate-900/70">
                    {paymentFeedback.isCancelled ? paymentFeedback.code : `HTTP ${paymentFeedback.httpStatus}`}
                  </span>
                </div>
                <p className="text-xs">{paymentFeedback.message}</p>
                {paymentFeedback.transactionId && (
                  <p className="text-xs font-mono pt-1">
                    ID Transaksi Gateway: <strong>{paymentFeedback.transactionId}</strong>
                    {paymentFeedback.ok && paymentFeedback.remainingAmount > 0 && (
                      <span>
                        {" "}
                        • Sisa Pelunasan: <strong>{formatRupiah(paymentFeedback.remainingAmount)}</strong>
                      </span>
                    )}
                  </p>
                )}
                {paymentFeedback.ok && !paymentFeedback.isCancelled && paymentFeedback.bookingId && (
                  <div className="pt-2">
                    <button
                      type="button"
                      disabled={downloadingInvoiceId === paymentFeedback.bookingId}
                      onClick={() => handleDownloadInvoice(paymentFeedback.bookingId)}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                    >
                      {downloadingInvoiceId === paymentFeedback.bookingId
                        ? "Menyiapkan PDF..."
                        : "📄 Unduh Invoice / Kwitansi PDF"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {unpaidApprovedBookings.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Tidak ada pengajuan Approved yang menunggu pembayaran. Pengajuan yang sudah lunas
                  dapat dilihat pada menu Daftar Transaksi.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("transactions")}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
                >
                  Lihat Daftar Transaksi
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Sidebar Daftar Pengajuan Approved & Belum Lunas */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 h-fit">
                  <h2 className="font-bold text-sm text-slate-700 dark:text-slate-200 uppercase tracking-wide">
                    Approved Belum Lunas ({unpaidApprovedBookings.length})
                  </h2>
                  {unpaidApprovedBookings.map((b) => {
                    const approvedNominal = b.final_price ?? b.current_offer_price;
                    const isDpPaid = b.payment_status === "DP_PAID";
                    const isFailed = b.payment_status === "FAILED";
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setSelectedPaymentBookingId(b.id);
                          setConfirmCancelPaymentId(null);
                          setPaymentFeedback(null);
                        }}
                        className={`w-full text-left p-3.5 rounded-xl border transition ${
                          selectedPaymentBooking?.id === b.id
                            ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40"
                            : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <p className="font-bold text-sm text-slate-800 dark:text-slate-100">
                            {b.venue?.name}
                          </p>
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                              isDpPaid
                                ? "bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300"
                                : isFailed
                                ? "bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-300"
                                : "bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300"
                            }`}
                          >
                            {isDpPaid ? "DP DIBAYAR" : isFailed ? "GAGAL" : "BELUM BAYAR"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          #LITHANGS-{String(b.id).padStart(4, "0")} • Acara: {b.event_date}
                        </p>
                        <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-1.5">
                          {isDpPaid
                            ? `Sisa: ${formatRupiah(b.remaining_amount)}`
                            : formatRupiah(approvedNominal)}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Form Pembayaran ke Mock Payment Gateway */}
                <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
                  {selectedPaymentBooking &&
                    (() => {
                      const approvedTotal =
                        selectedPaymentBooking.final_price ??
                        selectedPaymentBooking.current_offer_price ??
                        0;
                      const paidSoFar = selectedPaymentBooking.paid_amount || 0;
                      const isDpStageDone =
                        selectedPaymentBooking.payment_status === "DP_PAID" || paidSoFar > 0;
                      const remainingBalance = Math.max(0, approvedTotal - paidSoFar);
                      const calculatedDp = Math.max(
                        1,
                        Math.round((approvedTotal * (Number(dpPercentage) || 30)) / 100)
                      );
                      const currentChargeAmount = isDpStageDone
                        ? remainingBalance
                        : paymentType === "DP"
                        ? calculatedDp
                        : approvedTotal;

                      return (
                        <>
                          <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                                Menu Pembayaran Venue
                              </h2>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Terhubung langsung ke API{" "}
                                <span className="font-semibold text-blue-600 dark:text-blue-400">
                                  Mock Payment Gateway
                                </span>{" "}
                                untuk pengajuan{" "}
                                <span className="font-semibold">
                                  #LITHANGS-{String(selectedPaymentBooking.id).padStart(4, "0")} (
                                  {selectedPaymentBooking.venue?.name})
                                </span>
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {isDpStageDone && (
                                <button
                                  type="button"
                                  disabled={downloadingInvoiceId === selectedPaymentBooking.id}
                                  onClick={() => handleDownloadInvoice(selectedPaymentBooking.id)}
                                  className="px-3 py-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                                >
                                  {downloadingInvoiceId === selectedPaymentBooking.id
                                    ? "Menyiapkan..."
                                    : "📄 Invoice PDF"}
                                </button>
                              )}
                              <span
                                className={`text-xs px-3 py-1 rounded-full font-bold ${
                                  isDpStageDone
                                    ? "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
                                    : selectedPaymentBooking.payment_status === "FAILED"
                                    ? "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300"
                                    : "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300"
                                }`}
                              >
                                {isDpStageDone
                                  ? "DP_PAID • MENUNGGU PELUNASAN"
                                  : selectedPaymentBooking.payment_status === "FAILED"
                                  ? "PEMBAYARAN DITOLAK"
                                  : "UNPAID • MENUNGGU PEMBAYARAN"}
                              </span>
                            </div>
                          </div>

                          {/* Ringkasan Progres Cicilan / Skema Pembayaran */}
                          {isDpStageDone ? (
                            <div className="p-4 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-2 text-xs">
                              <div className="flex flex-wrap justify-between items-center gap-2">
                                <span className="font-bold text-blue-900 dark:text-blue-200 text-sm">
                                  Tahap Pelunasan Sisa Tagihan
                                </span>
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  🔒 Tanggal {selectedPaymentBooking.event_date} Sudah Terkunci
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                  <p className="text-slate-500">Total Harga Approved</p>
                                  <p className="font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                                    {formatRupiah(approvedTotal)}
                                  </p>
                                </div>
                                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                  <p className="text-slate-500">
                                    DP Terbayar ({selectedPaymentBooking.dp_percentage || 30}%)
                                  </p>
                                  <p className="font-bold text-blue-700 dark:text-blue-400 mt-0.5">
                                    {formatRupiah(paidSoFar)}
                                  </p>
                                </div>
                                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800">
                                  <p className="text-slate-500">Sisa Pelunasan Sekarang</p>
                                  <p className="font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                                    {formatRupiah(remainingBalance)}
                                  </p>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                                Pilih Skema Pembayaran
                              </label>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <button
                                  type="button"
                                  onClick={() => handlePaymentSchemeChange("DP", dpPercentage)}
                                  className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                                    paymentType === "DP"
                                      ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
                                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                                  }`}
                                >
                                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                    Bayar DP / Cicilan ({dpPercentage}%)
                                  </p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                    Kunci tanggal sekarang dengan DP{" "}
                                    <strong className="text-emerald-700 dark:text-emerald-400">
                                      {formatRupiah(calculatedDp)}
                                    </strong>
                                    , lunasi sisanya nanti.
                                  </p>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handlePaymentSchemeChange("FULL", dpPercentage)}
                                  className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                                    paymentType === "FULL"
                                      ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
                                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                                  }`}
                                >
                                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                    Bayar Langsung Lunas (100%)
                                  </p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                    Bayar penuh{" "}
                                    <strong className="text-emerald-700 dark:text-emerald-400">
                                      {formatRupiah(approvedTotal)}
                                    </strong>{" "}
                                    dalam satu transaksi.
                                  </p>
                                </button>
                              </div>

                              {paymentType === "DP" && (
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                                    Persentase DP:
                                  </span>
                                  {[20, 30, 50].map((pct) => (
                                    <button
                                      key={pct}
                                      type="button"
                                      onClick={() => handlePaymentSchemeChange("DP", pct)}
                                      className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                                        Number(dpPercentage) === pct
                                          ? "bg-emerald-600 text-white"
                                          : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                                      }`}
                                    >
                                      DP {pct}%
                                    </button>
                                  ))}
                                  <span className="text-xs text-slate-500 dark:text-slate-400 ml-auto">
                                    Sisa pelunasan:{" "}
                                    <strong>
                                      {formatRupiah(Math.max(0, approvedTotal - calculatedDp))}
                                    </strong>
                                  </span>
                                </div>
                              )}
                            </div>
                          )}

                          {!selectedPaymentBooking.venue?.owner_account_number && (
                            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs">
                              Pemilik venue ({selectedPaymentBooking.venue?.owner_name}) belum memasang
                              nomor rekening pada Profil Vendor.
                            </div>
                          )}

                          <form onSubmit={handleSendPayment} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                  No. Rekening Tujuan (Dari Profil Vendor)
                                </label>
                                <div className="flex items-center gap-2">
                                  {selectedPaymentBooking.venue?.owner_bank_code && (
                                    <span className="px-3 py-2.5 rounded-xl bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-xs font-bold">
                                      {selectedPaymentBooking.venue.owner_bank_code}
                                    </span>
                                  )}
                                  <input
                                    type="text"
                                    readOnly
                                    value={
                                      selectedPaymentBooking.venue?.owner_account_number ||
                                      "Belum dipasang di Profil Vendor"
                                    }
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 font-mono text-sm font-semibold cursor-not-allowed"
                                  />
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                  Penerima:{" "}
                                  <span className="font-medium text-slate-700 dark:text-slate-200">
                                    {selectedPaymentBooking.venue?.owner_account_name ||
                                      selectedPaymentBooking.venue?.owner_name}
                                  </span>
                                </p>
                              </div>

                              <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                  {isDpStageDone
                                    ? "Nominal Pelunasan (Sisa dari Nominal Approved)"
                                    : paymentType === "DP"
                                    ? `Nominal DP ${dpPercentage}% (Dari Nominal Approved)`
                                    : "Nominal Pembayaran Lunas (Dari Nominal Approved)"}
                                </label>
                                <input
                                  type="text"
                                  readOnly
                                  value={formatRupiah(currentChargeAmount)}
                                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-emerald-700 dark:text-emerald-400 font-bold text-sm cursor-not-allowed"
                                />
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                  Total Approved: {formatRupiah(approvedTotal)} • Acara:{" "}
                                  {selectedPaymentBooking.event_date}
                                </p>
                              </div>
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                Deskripsi Pembayaran
                              </label>
                              <textarea
                                required
                                rows={3}
                                placeholder="Masukkan keterangan atau deskripsi pembayaran..."
                                value={paymentDescription}
                                onChange={(e) => setPaymentDescription(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                              />
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                              {confirmCancelPaymentId === selectedPaymentBooking.id ? (
                                <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800">
                                  <span className="text-xs font-semibold text-red-700 dark:text-red-300">
                                    Yakin batalkan pengajuan ini?
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isCancellingPayment}
                                    onClick={handleCancelApprovedPayment}
                                    className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold transition cursor-pointer"
                                  >
                                    {isCancellingPayment ? "Membatalkan..." : "Ya, Batalkan"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isCancellingPayment}
                                    onClick={() => setConfirmCancelPaymentId(null)}
                                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                                  >
                                    Tidak
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isSendingPayment || isCancellingPayment}
                                  onClick={() =>
                                    setConfirmCancelPaymentId(selectedPaymentBooking.id)
                                  }
                                  className="px-5 py-2.5 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 text-red-600 dark:text-red-400 text-sm font-semibold transition cursor-pointer disabled:opacity-50"
                                >
                                  Batalkan Pembayaran
                                </button>
                              )}

                              <button
                                type="submit"
                                disabled={
                                  isSendingPayment ||
                                  isCancellingPayment ||
                                  !selectedPaymentBooking.venue?.owner_account_number ||
                                  !paymentDescription.trim()
                                }
                                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-bold shadow-sm transition cursor-pointer disabled:cursor-not-allowed ml-auto"
                              >
                                {isSendingPayment
                                  ? "Mengirim ke Payment Gateway..."
                                  : isDpStageDone
                                  ? "Kirim Pelunasan"
                                  : paymentType === "DP"
                                  ? `Kirim DP (${dpPercentage}%)`
                                  : "Kirim"}
                              </button>
                            </div>
                          </form>
                        </>
                      );
                    })()}
                </div>
              </div>
            )}
          </div>
        )}

        {/* MENU PENCATATAN LIST TRANSAKSI (APPROVED & DITOLAK / DIBATALKAN) */}
        {activeTab === "transactions" && user && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("venues")}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white shadow-sm inline-flex items-center gap-1 transition"
              >
                ← Kembali ke Semua Venue
              </button>
              <button
                type="button"
                onClick={fetchBookings}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition"
              >
                Refresh Transaksi
              </button>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Pencatatan Daftar Transaksi
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Rekap seluruh transaksi yang telah selesai diproses, baik disetujui (Approved) maupun ditolak/dibatalkan.
                  </p>
                </div>

                {/* Filter Status Transaksi */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTransactionFilter("ALL")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                      transactionFilter === "ALL"
                        ? "bg-blue-600 text-white"
                        : "border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    Semua ({recordedTransactions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransactionFilter("APPROVED")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                      transactionFilter === "APPROVED"
                        ? "bg-blue-600 text-white"
                        : "border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    Approved ({approvedTransactionsAll.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransactionFilter("REJECTED")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                      transactionFilter === "REJECTED"
                        ? "bg-blue-600 text-white"
                        : "border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    Ditolak / Batal ({rejectedTransactionsAll.length})
                  </button>
                </div>
              </div>

              {displayedTransactions.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
                  Belum ada catatan transaksi selesai untuk kategori ini.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 text-xs uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                        <th className="py-3 px-4">ID / Tanggal</th>
                        <th className="py-3 px-4">Venue</th>
                        <th className="py-3 px-4">Pemesan</th>
                        <th className="py-3 px-4">Tanggal Acara</th>
                        <th className="py-3 px-4">Harga Awal</th>
                        <th className="py-3 px-4">Nilai Transaksi</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {displayedTransactions.map((trx) => {
                        const dealAmount =
                          trx.status === "APPROVED"
                            ? trx.final_price ?? trx.current_offer_price
                            : trx.current_offer_price;
                        return (
                          <tr
                            key={trx.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                          >
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="font-bold text-slate-800 dark:text-slate-100">
                                #TRX-{String(trx.id).padStart(4, "0")}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {formatDateTime(trx.created_at)}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-slate-800 dark:text-slate-100">
                                {trx.venue?.name || "-"}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {trx.venue?.location || "-"}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-medium text-slate-800 dark:text-slate-100">
                                {trx.customer_name}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {trx.customer_phone}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="text-slate-800 dark:text-slate-200">{trx.event_date}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {trx.guest_count} Tamu
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                              {formatRupiah(trx.base_price)}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p
                                className={`font-bold ${
                                  trx.status === "APPROVED"
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-slate-500 dark:text-slate-400 line-through"
                                }`}
                              >
                                {formatRupiah(dealAmount)}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {trx.status === "APPROVED" ? "Harga Deal" : "Tawaran Terakhir"}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="flex flex-col items-start gap-1">
                                <span
                                  className={`text-[11px] px-2.5 py-1 rounded-full font-semibold ${
                                    trx.status === "APPROVED"
                                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
                                      : "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300"
                                  }`}
                                >
                                  {trx.status}
                                </span>
                                {trx.status === "APPROVED" && (
                                  <span
                                    className={`text-[10px] font-bold ${
                                      trx.payment_status === "PAID"
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : trx.payment_status === "DP_PAID"
                                        ? "text-blue-600 dark:text-blue-400"
                                        : trx.payment_status === "FAILED"
                                        ? "text-red-600 dark:text-red-400"
                                        : "text-amber-600 dark:text-amber-400"
                                    }`}
                                  >
                                    {trx.payment_status === "PAID"
                                      ? `LUNAS 100% (${trx.payment_transaction_id || ""})`
                                      : trx.payment_status === "DP_PAID"
                                      ? `DP DIBAYAR (${formatRupiah(trx.paid_amount)})`
                                      : trx.payment_status === "FAILED"
                                      ? "GAGAL BAYAR"
                                      : "BELUM DIBAYAR"}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                {hasPaidInvoice(trx) && (
                                  <button
                                    type="button"
                                    disabled={downloadingInvoiceId === trx.id}
                                    onClick={() => handleDownloadInvoice(trx.id)}
                                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                                  >
                                    {downloadingInvoiceId === trx.id ? "PDF..." : "📄 Invoice"}
                                  </button>
                                )}
                                {user.role === "customer" &&
                                  trx.status === "APPROVED" &&
                                  trx.payment_status !== "PAID" && (
                                    <button
                                      type="button"
                                      onClick={() => openPaymentMenuForBooking(trx)}
                                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white transition"
                                    >
                                      {trx.payment_status === "DP_PAID" ? "Pelunasan" : "Pembayaran"}
                                    </button>
                                  )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedBookingId(trx.id);
                                    setActiveTab("negotiations");
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition"
                                >
                                  Lihat Detail
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* MENU LAPORAN TRANSAKSI & PEMASUKAN VENDOR */}
        {activeTab === "report" && user?.role === "vendor" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("venues")}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white shadow-sm inline-flex items-center gap-1 transition"
              >
                ← Kembali ke Semua Venue
              </button>
              <button
                type="button"
                onClick={fetchBookings}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition"
              >
                Refresh Laporan
              </button>
            </div>

            {/* Kartu Ringkasan Pemasukan Vendor */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-1 bg-blue-600 text-white rounded-2xl p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
                  Total Pemasukan Approved
                </p>
                <p className="text-2xl font-bold mt-2">
                  {formatRupiah(computedVendorReport.total_approved_income)}
                </p>
                <p className="text-xs text-blue-100 mt-2">
                  Akumulasi dari {computedVendorReport.approved_count} transaksi yang disetujui
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Transaksi Disetujui (Approved)
                </p>
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">
                  {computedVendorReport.approved_count} Transaksi
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                  Negosiasi aktif saat ini: {computedVendorReport.negotiating_count} pengajuan
                </p>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Transaksi Ditolak / Dibatalkan
                </p>
                <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-2">
                  {computedVendorReport.rejected_count} Transaksi
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                  Tidak dihitung ke dalam total pemasukan
                </p>
              </div>
            </div>

            {/* Rekap Pemasukan per Venue */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Rekap Pemasukan per Venue
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ringkasan performa transaksi dan pemasukan disetujui pada masing-masing venue milik Anda.
                </p>
              </div>

              {computedVendorReport.venue_summaries.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                  Anda belum memiliki venue terdaftar.
                </p>
              ) : (
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 text-xs uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                        <th className="py-3 px-4">Nama Venue</th>
                        <th className="py-3 px-4">Lokasi</th>
                        <th className="py-3 px-4 text-center">Approved</th>
                        <th className="py-3 px-4 text-center">Ditolak / Batal</th>
                        <th className="py-3 px-4 text-right">Pemasukan Approved</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {computedVendorReport.venue_summaries.map((vs) => (
                        <tr
                          key={vs.venue_id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                        >
                          <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-100">
                            {vs.venue_name}
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                            {vs.location}
                          </td>
                          <td className="py-3 px-4 text-center font-semibold text-emerald-600 dark:text-emerald-400">
                            {vs.approved_count}
                          </td>
                          <td className="py-3 px-4 text-center font-semibold text-red-600 dark:text-red-400">
                            {vs.rejected_count}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">
                            {formatRupiah(vs.approved_income)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Rincian Daftar Transaksi Pemasukan (Approved) */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Rincian Transaksi Pemasukan (Approved)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Daftar transaksi yang telah disetujui dan masuk ke dalam laporan pemasukan vendor.
                </p>
              </div>

              {computedVendorReport.approved_transactions.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
                  Belum ada transaksi berstatus Approved.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 text-xs uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                        <th className="py-3 px-4">ID Transaksi</th>
                        <th className="py-3 px-4">Venue</th>
                        <th className="py-3 px-4">Pemesan</th>
                        <th className="py-3 px-4">Tanggal Acara</th>
                        <th className="py-3 px-4 text-right">Harga Awal</th>
                        <th className="py-3 px-4 text-right">Pemasukan Disetujui</th>
                        <th className="py-3 px-4 text-right">Invoice</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {computedVendorReport.approved_transactions.map((trx) => (
                        <tr
                          key={trx.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                        >
                          <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            #TRX-{String(trx.id).padStart(4, "0")}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-100">
                            {trx.venue?.name || "-"}
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                            {trx.customer_name}
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {trx.event_date} ({trx.guest_count} Tamu)
                          </td>
                          <td className="py-3 px-4 text-right text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {formatRupiah(trx.base_price)}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                            {formatRupiah(trx.final_price ?? trx.current_offer_price)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {hasPaidInvoice(trx) ? (
                              <button
                                type="button"
                                disabled={downloadingInvoiceId === trx.id}
                                onClick={() => handleDownloadInvoice(trx.id)}
                                className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                              >
                                {downloadingInvoiceId === trx.id ? "PDF..." : "📄 PDF"}
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400 dark:text-slate-500">
                                Belum Bayar
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-blue-50/80 dark:bg-slate-800/90 border-t-2 border-blue-200 dark:border-slate-700 font-bold">
                        <td
                          colSpan={5}
                          className="py-3.5 px-4 text-right text-slate-800 dark:text-slate-100"
                        >
                          Total Pemasukan Approved
                        </td>
                        <td className="py-3.5 px-4 text-right text-blue-700 dark:text-blue-400 text-base whitespace-nowrap">
                          {formatRupiah(computedVendorReport.total_approved_income)}
                        </td>
                        <td className="py-3.5 px-4" />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* MODAL LOGIN & REGISTER */}
      {authModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {authMode === "login" ? "Masuk Akun" : "Daftar Akun Baru"}
              </h3>
              <button
                onClick={() => setAuthModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xl leading-none"
              >
                ×
              </button>
            </div>

            {authError && (
              <div className="mb-3 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs">
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {authMode === "register" && (
                <>
                  <div>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Daftar Sebagai
                    </label>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <button
                        type="button"
                        onClick={() => setAuthForm({ ...authForm, role: "customer" })}
                        className={`py-2 rounded-lg text-xs font-semibold border transition ${
                          authForm.role === "customer"
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        Calon Pengantin
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuthForm({ ...authForm, role: "vendor" })}
                        className={`py-2 rounded-lg text-xs font-semibold border transition ${
                          authForm.role === "vendor"
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        Pemilik Venue
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Nama Lengkap / Nama Vendor
                    </label>
                    <input
                      required
                      type="text"
                      value={authForm.name}
                      onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      No. WhatsApp / HP
                    </label>
                    <input
                      required
                      type="text"
                      value={authForm.phone}
                      onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })}
                      className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  {authForm.role === "vendor" && (
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          Bank
                        </label>
                        <select
                          value={authForm.bank_code}
                          onChange={(e) =>
                            setAuthForm({ ...authForm, bank_code: e.target.value })
                          }
                          className="w-full mt-1 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                        >
                          {["BCA", "MANDIRI", "BNI", "BRI", "BSI", "CIMB", "PERMATA"].map(
                            (b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                      <div className="col-span-2">
                        <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          No. Rekening Vendor
                        </label>
                        <input
                          type="text"
                          placeholder="5-20 digit angka"
                          value={authForm.bank_account_number}
                          onChange={(e) =>
                            setAuthForm({
                              ...authForm,
                              bank_account_number: e.target.value,
                            })
                          }
                          className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-mono focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Email
                </label>
                <input
                  required
                  type="email"
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Password
                </label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition"
              >
                {authMode === "login" ? "Masuk" : "Daftar & Masuk"}
              </button>
            </form>

            {authMode === "login" && (
              <div className="mt-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <p className="font-semibold text-slate-700 dark:text-slate-200">
                  Akun Demo (password: password123):
                </p>
                <p>
                  • Calon Pengantin:{" "}
                  <code className="text-blue-600 dark:text-blue-400">customer@lithangs.id</code>
                </p>
                <p>
                  • Vendor Jakarta:{" "}
                  <code className="text-emerald-600 dark:text-emerald-400">vendor@lithangs.id</code>
                </p>
                <p>
                  • Vendor Bali:{" "}
                  <code className="text-emerald-600 dark:text-emerald-400">bali@lithangs.id</code>
                </p>
              </div>
            )}

            <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
              {authMode === "login" ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === "login" ? "register" : "login");
                  setAuthError("");
                }}
                className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
              >
                {authMode === "login" ? "Daftar sekarang" : "Masuk di sini"}
              </button>
            </p>
          </div>
        </div>
      )}

      {/* MODAL KALENDER KETERSEDIAAN TANGGAL VENUE */}
      {calendarVenue && (
        <div
          onClick={() => setCalendarVenue(null)}
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex justify-between items-start gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Kalender Ketersediaan
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {calendarVenue.name} • {calendarVenue.location}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCalendarVenue(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xl leading-none"
              >
                ×
              </button>
            </div>

            <VenueCalendar
              bookedDates={calendarVenue.booked_dates || []}
              pendingDates={calendarVenue.pending_dates || []}
              selectedDate={calendarPickedDate}
              onSelectDate={(iso) => setCalendarPickedDate(iso)}
            />

            {(!user || user.role === "customer") && calendarVenue.is_active !== false && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  {calendarPickedDate
                    ? `Tanggal dipilih: ${calendarPickedDate}`
                    : "Klik tanggal tersedia untuk memesan"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const targetVenue = calendarVenue;
                    const picked = calendarPickedDate;
                    setCalendarVenue(null);
                    openBookingModal(targetVenue, picked);
                  }}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
                >
                  Booking Venue Ini
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL BOOKING & PENAWARAN AWAL (CUSTOMER) */}
      {selectedVenue && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-xl max-h-[92vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Kontak & Negosiasi: {selectedVenue.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Harga normal: {formatRupiah(selectedVenue.base_price)} • PIC:{" "}
              {selectedVenue.owner_name}
            </p>

            <form onSubmit={handleCreateBooking} className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1">
                  Pilih Tanggal Acara pada Kalender Ketersediaan
                </label>
                <VenueCalendar
                  compact
                  bookedDates={selectedVenue.booked_dates || []}
                  pendingDates={selectedVenue.pending_dates || []}
                  selectedDate={bookingForm.event_date}
                  onSelectDate={(iso) =>
                    setBookingForm({ ...bookingForm, event_date: iso })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Tanggal Pernikahan Terpilih
                  </label>
                  <input
                    required
                    type="date"
                    value={bookingForm.event_date}
                    onChange={(e) =>
                      setBookingForm({ ...bookingForm, event_date: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                  />
                  {(selectedVenue.booked_dates || []).includes(bookingForm.event_date) && (
                    <p className="text-[11px] text-red-600 dark:text-red-400 font-semibold mt-1">
                      Tanggal ini sudah terkunci (sudah dibayar). Pilih tanggal lain!
                    </p>
                  )}
                  {(selectedVenue.pending_dates || []).includes(bookingForm.event_date) && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold mt-1">
                      Tanggal ini terkunci karena menunggu pembayaran pengajuan lain (hanya terbuka kembali jika dibatalkan).
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Jumlah Tamu
                  </label>
                  <input
                    required
                    type="number"
                    min="10"
                    max={selectedVenue.capacity}
                    value={bookingForm.guest_count}
                    onChange={(e) =>
                      setBookingForm({ ...bookingForm, guest_count: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  No. WhatsApp / HP
                </label>
                <input
                  required
                  type="text"
                  value={bookingForm.customer_phone}
                  onChange={(e) =>
                    setBookingForm({ ...bookingForm, customer_phone: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Harga yang Diajukan (Rp)
                </label>
                <input
                  required
                  type="number"
                  min="1000000"
                  value={bookingForm.offered_price}
                  onChange={(e) =>
                    setBookingForm({ ...bookingForm, offered_price: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-blue-600 dark:text-blue-400 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Pesan ke Pemilik Venue
                </label>
                <textarea
                  required
                  rows={3}
                  value={bookingForm.message}
                  onChange={(e) =>
                    setBookingForm({ ...bookingForm, message: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedVenue(null)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    !bookingForm.event_date ||
                    (selectedVenue.booked_dates || []).includes(bookingForm.event_date) ||
                    (selectedVenue.pending_dates || []).includes(bookingForm.event_date)
                  }
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-semibold transition"
                >
                  Kirim Pengajuan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH VENUE (VENDOR) */}
      {venueModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Tambah Wedding Venue Baru
            </h3>
            <form onSubmit={handleCreateVenue} className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Nama Venue
                </label>
                <input
                  required
                  type="text"
                  value={newVenueForm.name}
                  onChange={(e) => setNewVenueForm({ ...newVenueForm, name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Lokasi
                  </label>
                  <input
                    required
                    type="text"
                    value={newVenueForm.location}
                    onChange={(e) =>
                      setNewVenueForm({ ...newVenueForm, location: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Kapasitas Tamu
                  </label>
                  <input
                    required
                    type="number"
                    min="20"
                    value={newVenueForm.capacity}
                    onChange={(e) =>
                      setNewVenueForm({ ...newVenueForm, capacity: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Harga Awal (Rp)
                </label>
                <input
                  required
                  type="number"
                  min="1000000"
                  value={newVenueForm.base_price}
                  onChange={(e) =>
                    setNewVenueForm({ ...newVenueForm, base_price: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  URL Foto Venue
                </label>
                <input
                  required
                  type="url"
                  value={newVenueForm.image_url}
                  onChange={(e) =>
                    setNewVenueForm({ ...newVenueForm, image_url: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Deskripsi
                </label>
                <textarea
                  required
                  rows={3}
                  value={newVenueForm.description}
                  onChange={(e) =>
                    setNewVenueForm({ ...newVenueForm, description: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setVenueModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition"
                >
                  Simpan Venue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT VENUE (VENDOR) */}
      {editingVenue && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Edit Wedding Venue
              </h3>
              <button
                type="button"
                onClick={() => setEditingVenue(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xl leading-none"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleUpdateVenue} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Nama Venue
                </label>
                <input
                  required
                  type="text"
                  value={editVenueForm.name}
                  onChange={(e) =>
                    setEditVenueForm({ ...editVenueForm, name: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Lokasi
                  </label>
                  <input
                    required
                    type="text"
                    value={editVenueForm.location}
                    onChange={(e) =>
                      setEditVenueForm({ ...editVenueForm, location: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Kapasitas Tamu
                  </label>
                  <input
                    required
                    type="number"
                    min="20"
                    value={editVenueForm.capacity}
                    onChange={(e) =>
                      setEditVenueForm({ ...editVenueForm, capacity: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Harga Awal (Rp)
                </label>
                <input
                  required
                  type="number"
                  min="1000000"
                  value={editVenueForm.base_price}
                  onChange={(e) =>
                    setEditVenueForm({ ...editVenueForm, base_price: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  URL Foto Venue
                </label>
                <input
                  required
                  type="url"
                  value={editVenueForm.image_url}
                  onChange={(e) =>
                    setEditVenueForm({ ...editVenueForm, image_url: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Deskripsi
                </label>
                <textarea
                  required
                  rows={3}
                  value={editVenueForm.description}
                  onChange={(e) =>
                    setEditVenueForm({ ...editVenueForm, description: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editVenueForm.is_active}
                  onChange={(e) =>
                    setEditVenueForm({ ...editVenueForm, is_active: e.target.checked })
                  }
                  className="mt-0.5 w-4 h-4 accent-blue-600"
                />
                <span className="text-xs text-slate-700 dark:text-slate-200">
                  <strong>Venue Aktif Menerima Pemesanan</strong>
                  <span className="block text-slate-500 dark:text-slate-400 mt-0.5">
                    Hilangkan centang untuk menonaktifkan venue sementara dari katalog customer.
                  </span>
                </span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingVenue(null)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL EDIT PROFIL (CUSTOMER & VENDOR) */}
      {profileModalOpen && user && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {user.role === "vendor"
                    ? "Edit Profil & Rekening Vendor"
                    : "Edit Profil Calon Pengantin"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {user.role === "vendor"
                    ? "Perbarui nama, email, password, serta nomor rekening penerima pembayaran."
                    : "Perbarui nama lengkap, alamat email, dan password akun Anda."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xl leading-none"
              >
                ×
              </button>
            </div>

            {profileError && (
              <div className="mb-3 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs">
                {profileError}
              </div>
            )}

            {profileSuccess && (
              <div className="mb-3 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                {profileSuccess}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {user.role === "vendor" ? "Nama Vendor" : "Nama Lengkap"}
                </label>
                <input
                  required
                  type="text"
                  value={profileForm.name}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, name: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Email
                </label>
                <input
                  required
                  type="email"
                  value={profileForm.email}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, email: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Password Baru{" "}
                  <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <input
                  type="password"
                  minLength={6}
                  placeholder="Kosongkan jika tidak ingin mengubah password"
                  value={profileForm.password}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, password: e.target.value })
                  }
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              {user.role === "vendor" && (
                <>
                  <div>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      No. WhatsApp / HP
                    </label>
                    <input
                      required
                      type="text"
                      value={profileForm.phone}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, phone: e.target.value })
                      }
                      className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Kode Bank
                      </label>
                      <select
                        value={profileForm.bank_code}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            bank_code: e.target.value,
                          })
                        }
                        className="w-full mt-1 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                      >
                        {[
                          "BCA",
                          "MANDIRI",
                          "BNI",
                          "BRI",
                          "BSI",
                          "CIMB",
                          "PERMATA",
                        ].map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-2">
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        No. Rekening Vendor
                      </label>
                      <input
                        required
                        type="text"
                        placeholder="Contoh: 1234567890"
                        value={profileForm.bank_account_number}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            bank_account_number: e.target.value,
                          })
                        }
                        className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-mono focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Atas Nama Pemilik Rekening
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Budi Santoso"
                      value={profileForm.bank_account_name}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          bank_account_name: e.target.value,
                        })
                      }
                      className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition"
                >
                  {profileSaving ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
