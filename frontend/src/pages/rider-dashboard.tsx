import React, { useState, useEffect } from "react"
import {
    Package,
    UserCircle,
    Power,
    ChevronRight,
    CheckCircle2,
    Loader2,
    Bike,
    Navigation,
    MessageSquare,
    XCircle,
    History as HistoryIcon,
    Bell,
    DollarSign
} from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { useDispatch, useSelector } from "react-redux"
import { useNavigate } from "react-router-dom"
import { AppDispatch, RootState } from "@/store/store"
import {
    fetchRiderOrders,
    fetchRiderProfile,
    updateRiderOrderStatus,
    toggleRiderStatus,
    riderLogout,
    fetchRiderHistory,
    addAssignedOrder,
    notifyRiderArrival
} from "../store/slices/riderSlice"
import socketService from "@/services/socket"
import ChatWindow from "../components/ChatWindow"
import { toast } from "sonner"

type Tab = "orders" | "history" | "profile"

const ORDER_FLOW = {
    accepted: {
        label: "Mark as Picked Up",
        next: "picked_up",
        icon: Package,
        gradient: "from-blue-400 to-cyan-500",
        shadow: "shadow-blue-500/20"
    },
    picked_up: {
        label: "Start Delivery",
        next: "on_the_way",
        icon: Navigation,
        gradient: "from-indigo-400 to-blue-600",
        shadow: "shadow-indigo-500/20"
    },
    on_the_way: {
        label: "Complete Delivery",
        next: "delivered",
        icon: CheckCircle2,
        gradient: "from-emerald-400 to-teal-600",
        shadow: "shadow-emerald-500/20"
    },
    out_for_delivery: {
        label: "Complete Delivery",
        next: "delivered",
        icon: CheckCircle2,
        gradient: "from-emerald-400 to-teal-600",
        shadow: "shadow-emerald-500/20"
    },
}

interface OrderCardProps {
    order: any
    onStatusUpdate: (id: string, status: string) => void
    onOpenChat: (orderId: string) => void
    onNotifyArrival: (orderId: string) => void
    isUpdating: string | null
}

const OrderCard: React.FC<OrderCardProps> = ({ order, onStatusUpdate, onOpenChat, onNotifyArrival, isUpdating }) => {
    const flowConfig = ORDER_FLOW[order.status as keyof typeof ORDER_FLOW]
    const isUnpaidCash = order.paymentInfo?.method === 'Cash' && order.paymentInfo?.status === 'pending';

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            whileHover={{
                y: -6,
                scale: 1.02,
                boxShadow: "0 25px 50px -12px rgb(0 0 0 / 0.6)"
            }}
            whileTap={{ scale: 0.98 }}
            className="bg-slate-800/60 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-6 shadow-2xl relative overflow-hidden group"
        >
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full -mr-16 -mt-16 blur-3xl group-hover:bg-blue-500/20 transition-colors" />

            <div className="flex items-start justify-between mb-8 relative z-10">
                <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3">
                        <span className="text-[10px] font-black text-cyan-400 font-mono bg-cyan-400/10 px-2.5 py-1.5 rounded-lg tracking-wider uppercase border border-cyan-400/20">Order #{order.orderNumber?.slice(-6) || "----"}</span>
                        <button
                            onClick={() => onOpenChat(order._id)}
                            className="px-4 py-1.5 rounded-full bg-gradient-to-r from-blue-400 via-indigo-500 to-purple-600 text-white hover:opacity-90 transition-all flex items-center gap-2 text-[10px] font-black uppercase tracking-wider shadow-lg shadow-indigo-500/30"
                        >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Live Chat
                        </button>
                    </div>
                    <h3 className="text-white text-2xl font-black tracking-tight">{order.restaurant?.name || "Restaurant"}</h3>
                    <p className="text-xs text-slate-400 font-medium mt-1.5 flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5 text-slate-500" />
                        {order.restaurant?.address?.street || "No address"}
                    </p>
                </div>
                <div className="text-right">
                    <p className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-br from-white to-slate-400">Rs {order.pricing?.total || 0}</p>
                    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl mt-3 border ${isUnpaidCash
                        ? "bg-amber-400/10 border-amber-400/20 text-amber-400"
                        : "bg-emerald-400/10 border-emerald-400/20 text-emerald-400"
                        }`}>
                        <div className={`w-2 h-2 rounded-full ${isUnpaidCash ? "bg-amber-400 animate-pulse" : "bg-emerald-400"}`} />
                        <span className="text-[10px] font-black uppercase tracking-[0.1em]">
                            {order.paymentInfo?.method} • {isUnpaidCash ? "Unpaid" : "Paid"}
                        </span>
                    </div>
                </div>
            </div>

            <div className="space-y-5 mb-8 relative z-10">
                <div className="flex items-start gap-4 group/item">
                    <div className="w-10 h-10 rounded-2xl bg-slate-700/50 flex items-center justify-center border border-white/5 transition-colors group-hover/item:border-blue-400/30 shadow-inner">
                        <div className="w-2.5 h-2.5 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.6)]" />
                    </div>
                    <div>
                        <p className="text-[9px] text-slate-500 uppercase font-black tracking-[0.2em] mb-1">Pick up</p>
                        <p className="text-sm text-slate-200 font-bold group-hover/item:text-white transition-colors">{order.restaurant?.address?.street}</p>
                    </div>
                </div>
                <div className="flex items-start gap-4 group/item">
                    <div className="w-10 h-10 rounded-2xl bg-slate-700/50 flex items-center justify-center border border-white/5 transition-colors group-hover/item:border-emerald-400/30 shadow-inner">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
                    </div>
                    <div>
                        <p className="text-[9px] text-slate-500 uppercase font-black tracking-[0.2em] mb-1">Deliver to</p>
                        <p className="text-sm text-white font-black group-hover/item:scale-[1.01] origin-left transition-transform transition-colors">{order.deliveryAddress?.street}</p>
                        {order.deliveryAddress?.city && <p className="text-xs text-slate-400 mt-1 font-medium">{order.deliveryAddress.city}</p>}
                    </div>
                </div>
            </div>

            <div className="relative z-10 space-y-4">
                {["on_the_way", "out_for_delivery"].includes(order.status) && (
                    <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                            onNotifyArrival(order._id);
                            // Visual feedback
                            const audio = new Audio("https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3");
                            audio.play().catch(e => console.warn(e));
                        }}
                        disabled={isUpdating === order._id}
                        className={`w-full h-14 bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-110 text-white font-black rounded-2xl transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed shadow-xl shadow-orange-500/20 uppercase tracking-[0.15em] text-xs mb-3 border border-orange-400/50`}
                    >
                        <Bell className="w-5 h-5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)] animate-pulse" />
                        I Have Arrived
                    </motion.button>
                )}

                {flowConfig && (
                    <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => onStatusUpdate(order._id, flowConfig.next)}
                        disabled={isUpdating === order._id}
                        className={`w-full h-16 bg-gradient-to-r ${flowConfig.gradient} hover:brightness-110 text-white font-black rounded-2xl transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed shadow-xl ${flowConfig.shadow} uppercase tracking-[0.15em] text-xs`}
                    >
                        {isUpdating === order._id ? (
                            <Loader2 className="w-6 h-6 animate-spin" />
                        ) : (
                            <>
                                <flowConfig.icon className="w-6 h-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)]" />
                                {flowConfig.label}
                                <ChevronRight className="w-5 h-5 opacity-70" />
                            </>
                        )}
                    </motion.button>
                )}

                {["accepted", "picked_up", "on_the_way", "out_for_delivery"].includes(order.status) && (
                    <button
                        onClick={() => onStatusUpdate(order._id, "cancelled")}
                        disabled={isUpdating === order._id}
                        className="w-full py-4 border-2 border-slate-700/50 text-slate-400 hover:text-red-400 hover:border-red-400/30 hover:bg-red-400/5 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2.5"
                    >
                        <XCircle className="w-4 h-4" />
                        Abort Mission
                    </button>
                )}
            </div>
        </motion.div>
    )
}

const HistoryOrderCard: React.FC<{ order: any }> = ({ order }) => {
    const isDelivered = order.status === "delivered";
    const date = new Date(order.actualDeliveryTime || order.updatedAt).toLocaleDateString();

    return (
        <div className="bg-slate-800/40 backdrop-blur-xl border border-white/5 rounded-3xl p-5 hover:bg-slate-800/60 transition-colors group">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isDelivered ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                        {isDelivered ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                    </div>
                    <div>
                        <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest leading-none mb-1">Order #{order.orderNumber?.slice(-6)}</p>
                        <h4 className="text-white font-black leading-none">{order.restaurant?.name || "Restaurant"}</h4>
                    </div>
                </div>
                <div className="text-right">
                    <p className="text-white font-black">Rs {order.pricing?.deliveryFee || 0}</p>
                    <p className="text-[10px] text-slate-500 font-bold">{date}</p>
                </div>
            </div>
            <div className="flex items-center justify-between pt-4 border-t border-white/5">
                <span className={`text-[10px] font-black uppercase tracking-widest ${isDelivered ? 'text-emerald-400/60' : 'text-red-400/60'}`}>
                    {isDelivered ? "Delivered" : "Cancelled"}
                </span>
                {order.paymentInfo?.method === 'Cash' && (
                    <span className="text-[10px] text-slate-400 font-bold px-2 py-0.5 bg-white/5 rounded-md">
                        Collected: Rs {order.pricing?.total}
                    </span>
                )}
            </div>
        </div>
    );
};

const RiderDashboard = () => {
    const [activeTab, setActiveTab] = useState<Tab>("orders")
    const [updatingId, setUpdatingId] = useState<string | null>(null)
    const [selectedChatOrder, setSelectedChatOrder] = useState<string | null>(null)
    const dispatch = useDispatch<AppDispatch>()
    const navigate = useNavigate()
    const { orders, profile, isLoading } = useSelector((state: RootState) => state.rider)
    const [history, setHistory] = useState<any[]>([])
    const riderData = JSON.parse(localStorage.getItem("riderData") || "{}")

    useEffect(() => {
        if (!localStorage.getItem("riderToken")) {
            navigate("/rider/login", { replace: true })
            return
        }
        dispatch(fetchRiderOrders())
        dispatch(fetchRiderProfile())
    }, [dispatch, navigate])

    useEffect(() => {
        const socket = socketService.connect()
        if (socket) {
            socket.on("orderAssignedToRider", (data: { riderId: string; order: any }) => {
                if (data.riderId === riderData?._id || data.riderId === profile?._id) {
                    dispatch(addAssignedOrder(data.order))
                    toast.success("🚀 New Order Assigned!", {
                        description: `Pick up from ${data.order.restaurant?.name || "Restaurant"}`,
                        duration: 10000
                    });
                    try {
                        const audio = new Audio("/sounds/arrival.mp3");
                        audio.play().catch(e => {
                            console.warn("🔊 Local sound missing for assignment, falling back to CDN:", e);
                            new Audio("https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3").play();
                        });
                    } catch (e) {
                        console.error("Audio error:", e);
                    }
                }
            })
        }
        return () => {
            const s = socketService.getSocket()
            if (s) s.off("orderAssignedToRider")
        }
    }, [profile?._id, riderData?._id, dispatch])

    useEffect(() => {
        if (activeTab === "history") {
            dispatch(fetchRiderHistory()).then((res: any) => {
                if (res.payload) setHistory(res.payload)
            })
        }
    }, [activeTab, dispatch])

    const handleStatusUpdate = async (orderId: string, status: string) => {
        setUpdatingId(orderId)
        await dispatch(updateRiderOrderStatus({ orderId, status }))
        setUpdatingId(null)
    }

    const handleStatusToggle = async () => {
        if (!profile) return
        const newStatus = profile.riderStatus === "available" ? "offline" : "available"
        await dispatch(toggleRiderStatus(newStatus))
    }

    const handleLogout = () => {
        dispatch(riderLogout())
        navigate("/rider/login", { replace: true })
    }

    const tabs: { id: Tab; label: string; icon: any; count?: number }[] = [
        { id: "orders", label: "Active", icon: Package, count: orders.length },
        { id: "history", label: "History", icon: HistoryIcon },
        { id: "profile", label: "My Hub", icon: UserCircle },
    ]

    return (
        <div className="min-h-screen bg-[#050810] pb-24 selection:bg-cyan-500/30">
            {/* Header */}
            <header className="bg-[#050810]/90 backdrop-blur-2xl border-b border-white/5 sticky top-0 z-50 px-5 float-animation">
                <div className="max-w-2xl mx-auto flex items-center justify-between py-6">
                    <div className="flex items-center gap-5">
                        <motion.div
                            initial={{ rotate: -15, scale: 0.8 }}
                            animate={{ rotate: 0, scale: 1 }}
                            className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-[0_0_20px_rgba(6,182,212,0.3)] border border-white/10"
                        >
                            <Bike className="w-8 h-8" />
                        </motion.div>
                        <div>
                            <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
                                Rider HQ
                                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_10px_rgba(34,211,238,0.8)]" />
                            </h1>
                            <div className="flex items-center gap-2.5 mt-1.5">
                                <motion.div
                                    animate={{
                                        scale: profile?.riderStatus === "available" ? [1, 1.3, 1] : 1,
                                        opacity: profile?.riderStatus === "available" ? [1, 0.4, 1] : 1
                                    }}
                                    transition={{ repeat: Infinity, duration: 1.5 }}
                                    className={`w-2.5 h-2.5 rounded-full ${profile?.riderStatus === "available" ? "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.6)]" : "bg-slate-700"}`}
                                />
                                <p className="text-[10px] text-slate-500 font-black uppercase tracking-[0.25em]">{profile?.riderStatus || "Connecting..."}</p>
                            </div>
                        </div>
                    </div>
                    <motion.button
                        whileHover={{ scale: 1.1, rotate: 5 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={handleLogout}
                        className="p-4 rounded-[1.25rem] bg-slate-900/60 text-slate-500 hover:text-red-400 hover:border-red-400/30 transition-all border border-white/5 shadow-2xl"
                    >
                        <Power className="w-5 h-5" />
                    </motion.button>
                </div>
            </header>

            <div className="max-w-medium mx-auto px-5 py-10 space-y-10">
                {/* Status Quick Toggle */}
                {profile && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="bg-slate-800/40 backdrop-blur-2xl border-2 border-white/5 rounded-[3rem] p-10 flex flex-col items-center text-center shadow-2xl relative overflow-hidden"
                    >
                        <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-purple-500/5 pointer-events-none" />
                        <div className="w-20 h-20 rounded-[2rem] bg-slate-700/30 flex items-center justify-center mb-8 border border-white/5">
                            <Bike className={`w-10 h-10 ${profile.riderStatus === 'available' ? 'text-cyan-400' : 'text-slate-500'} transition-colors duration-500`} />
                        </div>
                        <h2 className="text-white font-black text-3xl mb-3 tracking-tight">Deployment Ready?</h2>
                        <p className="text-slate-400 text-sm mb-10 max-w-[280px] leading-relaxed font-medium">Link your account to the grid to begin receiving high-priority delivery missions.</p>
                        <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={handleStatusToggle}
                            className={`px-16 py-5 rounded-[2rem] text-sm font-black uppercase tracking-[0.25em] transition-all shadow-2xl relative z-10 ${profile.riderStatus === 'available'
                                ? 'bg-red-500/10 text-red-500 border border-red-500/30 shadow-red-500/10'
                                : 'bg-gradient-to-r from-cyan-400 via-blue-600 to-indigo-600 text-white border-0 shadow-cyan-500/30'
                                }`}
                        >
                            {profile.riderStatus === 'available' ? 'Go Offline' : 'Initialize Session'}
                        </motion.button>
                    </motion.div>
                )}

                {/* Tabs */}
                <div className="flex bg-slate-900/40 backdrop-blur-2xl rounded-3xl p-2 gap-2 border border-white/5 shadow-2xl relative overflow-hidden">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex-1 flex flex-col items-center justify-center gap-2 py-5 rounded-[1.5rem] text-[10px] font-black uppercase tracking-[0.2em] transition-all relative z-10 ${activeTab === tab.id
                                ? 'text-white'
                                : 'text-slate-500 hover:text-slate-300'
                                }`}
                        >
                            {activeTab === tab.id && (
                                <motion.div
                                    layoutId="activeTab"
                                    className="absolute inset-0 bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 rounded-[1.4rem] -z-10 shadow-2xl shadow-blue-600/40 border border-white/10"
                                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                />
                            )}
                            <tab.icon className={`w-6 h-6 ${activeTab === tab.id ? 'drop-shadow-[0_0_8px_white]' : ''}`} />
                            {tab.label}
                        </button>
                    ))}
                </div>

                <AnimatePresence mode="wait">
                    <motion.div
                        key={activeTab}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.3, type: "spring", stiffness: 100 }}
                    >
                        {activeTab === 'orders' && (
                            <div className="space-y-8">
                                {isLoading ? (
                                    <div className="flex flex-col items-center justify-center py-24 gap-6">
                                        <div className="relative">
                                            <Loader2 className="w-16 h-16 text-cyan-400 animate-spin" />
                                            <div className="absolute inset-0 blur-2xl bg-cyan-400/20 animate-pulse" />
                                        </div>
                                        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-500 animate-pulse">Syncing Mission Data...</p>
                                    </div>
                                ) : orders.length === 0 ? (
                                    <div className="text-center py-40 bg-slate-900/30 border border-dashed border-white/5 rounded-[4rem]">
                                        <motion.div
                                            animate={{ y: [0, -10, 0] }}
                                            transition={{ repeat: Infinity, duration: 4 }}
                                        >
                                            <Package className="w-24 h-24 mx-auto mb-8 opacity-10 text-cyan-400" />
                                        </motion.div>
                                        <p className="text-[10px] font-black uppercase tracking-[0.5em] text-slate-600">Grid is Neutral</p>
                                    </div>
                                ) : (
                                    <motion.div
                                        className="grid gap-8"
                                        initial="hidden"
                                        animate="visible"
                                        variants={{
                                            visible: { transition: { staggerChildren: 0.15 } }
                                        }}
                                    >
                                        {orders.map((order: any) => (
                                            <OrderCard
                                                key={order._id}
                                                order={order}
                                                onStatusUpdate={handleStatusUpdate}
                                                onOpenChat={setSelectedChatOrder}
                                                onNotifyArrival={(id) => dispatch(notifyRiderArrival(id))}
                                                isUpdating={updatingId}
                                            />
                                        ))}
                                    </motion.div>
                                )}
                            </div>
                        )}

                        {activeTab === 'history' && (
                            <div className="space-y-8">
                                <div className="grid grid-cols-2 gap-8">
                                    <motion.div
                                        whileHover={{ scale: 1.02 }}
                                        className="bg-slate-800/40 backdrop-blur-2xl border border-white/5 rounded-[2.5rem] p-10 text-center shadow-2xl relative overflow-hidden group"
                                    >
                                        <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                        <p className="text-5xl font-black text-white mb-3 tracking-tighter">
                                            <span className="text-emerald-400 text-lg align-top mr-1 font-bold">Rs</span>
                                            {profile?.stats?.totalEarnings || 0}
                                        </p>
                                        <p className="text-[10px] text-slate-500 font-black uppercase tracking-[0.3em]">Total Bounty</p>
                                    </motion.div>
                                    <motion.div
                                        whileHover={{ scale: 1.02 }}
                                        className="bg-slate-800/40 backdrop-blur-2xl border border-white/5 rounded-[2.5rem] p-10 text-center shadow-2xl relative overflow-hidden group"
                                    >
                                        <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                        <p className="text-5xl font-black text-white mb-3 tracking-tighter">{profile?.stats?.totalDeliveries || 0}</p>
                                        <p className="text-[10px] text-slate-500 font-black uppercase tracking-[0.3em]">Completed</p>
                                    </motion.div>
                                </div>

                                {/* History List */}
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between px-2">
                                        <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-[.4em]">Mission Log</h3>
                                        <span className="text-[10px] text-slate-600 font-bold">{history.length} Entries</span>
                                    </div>
                                    {history.length === 0 ? (
                                        <div className="py-20 text-center bg-slate-900/20 rounded-[3rem] border border-dashed border-white/5">
                                            <p className="text-[10px] text-slate-600 font-black uppercase tracking-widest">No history found</p>
                                        </div>
                                    ) : (
                                        <div className="grid gap-4">
                                            {history.map((order: any) => (
                                                <HistoryOrderCard key={order._id} order={order} />
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {activeTab === 'profile' && (
                            <div className="bg-slate-800/40 backdrop-blur-2xl border border-white/5 rounded-[4rem] p-12 text-center shadow-2xl relative overflow-hidden group">
                                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                <div className="w-32 h-32 rounded-[2.5rem] bg-gradient-to-br from-cyan-400 via-blue-600 to-indigo-600 mx-auto mb-8 flex items-center justify-center text-white shadow-2xl shadow-cyan-500/20 border-2 border-white/10 relative">
                                    <UserCircle className="w-16 h-16" />
                                    <div className="absolute -bottom-2 -right-2 bg-emerald-500 w-8 h-8 rounded-full border-4 border-[#050810] flex items-center justify-center">
                                        <div className="w-2 h-2 bg-white rounded-full animate-ping" />
                                    </div>
                                </div>
                                <h2 className="text-white text-3xl font-black mb-1 letter-tracking-tight">{profile?.name}</h2>
                                <p className="text-slate-400 text-sm font-bold uppercase tracking-[0.15em] mb-12 flex items-center justify-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-700" />
                                    {profile?.email}
                                </p>

                                <div className="grid grid-cols-2 gap-6 text-left mb-8">
                                    <div className="bg-white/5 rounded-[1.75rem] p-6 border border-white/5 hover:border-white/10 transition-colors">
                                        <p className="text-[10px] text-slate-500 uppercase font-black tracking-[0.2em] mb-2">Service ID</p>
                                        <p className="text-white text-lg font-mono font-bold tracking-tight">#{profile?._id.slice(-8).toUpperCase()}</p>
                                    </div>
                                    <div className="bg-white/5 rounded-[1.75rem] p-6 border border-white/5 hover:border-white/10 transition-colors">
                                        <p className="text-[10px] text-slate-500 uppercase font-black tracking-[0.2em] mb-2">Grid Status</p>
                                        <p className={`text-lg font-black uppercase tracking-widest ${profile?.riderStatus === 'available' ? 'text-cyan-400' : 'text-slate-600'}`}>
                                            {profile?.riderStatus}
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-6 text-left">
                                    <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-[.4em] px-2 mb-4 text-center">Financial Logistics</h3>
                                    
                                    <div className="grid gap-4">
                                        <div className="bg-gradient-to-br from-blue-500/10 to-indigo-500/5 rounded-3xl p-6 border border-blue-500/10 flex items-center justify-between">
                                            <div>
                                                <p className="text-[10px] text-blue-400 uppercase font-black tracking-widest mb-1">Lifetime Earnings</p>
                                                <h4 className="text-2xl text-white font-black">Rs {profile?.stats?.totalEarnings || 0}</h4>
                                            </div>
                                            <div className="w-12 h-12 bg-blue-500/20 rounded-2xl flex items-center justify-center">
                                                <DollarSign className="w-6 h-6 text-blue-400" />
                                            </div>
                                        </div>

                                        <div className="bg-gradient-to-br from-emerald-500/10 to-teal-500/5 rounded-3xl p-6 border border-emerald-500/10 flex items-center justify-between">
                                            <div>
                                                <p className="text-[10px] text-emerald-400 uppercase font-black tracking-widest mb-1">Total Deliveries</p>
                                                <h4 className="text-2xl text-white font-black">{profile?.stats?.totalDeliveries || 0}</h4>
                                            </div>
                                            <div className="w-12 h-12 bg-emerald-500/20 rounded-2xl flex items-center justify-center">
                                                <Bike className="w-6 h-6 text-emerald-400" />
                                            </div>
                                        </div>

                                        <div className="bg-gradient-to-br from-amber-500/10 to-orange-500/5 rounded-3xl p-6 border border-amber-500/10 flex items-center justify-between">
                                            <div>
                                                <p className="text-[10px] text-amber-400 uppercase font-black tracking-widest mb-1">Cash to Remit</p>
                                                <h4 className="text-2xl text-white font-black">Rs {profile?.stats?.pendingCashToRemit || 0}</h4>
                                            </div>
                                            <div className="w-12 h-12 bg-amber-500/20 rounded-2xl flex items-center justify-center">
                                                <Package className="w-6 h-6 text-amber-400" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </motion.div>
                </AnimatePresence>
            </div>

            {/* In-App Chat Layer */}
            <AnimatePresence>
                {selectedChatOrder && profile && (
                    <ChatWindow
                        orderId={selectedChatOrder}
                        userId={profile._id || (profile as any).id}
                        userName={profile.name}
                        userRole="rider"
                        onClose={() => setSelectedChatOrder(null)}
                    />
                )}
            </AnimatePresence>
        </div>
    )
}

export default RiderDashboard;
