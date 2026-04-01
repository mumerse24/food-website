import React, { useEffect, useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Bike, CheckCircle2, Clock, MapPin, MessageSquare, Phone, ArrowLeft, Loader2, Package, Truck } from "lucide-react"
import api from "@/services/api"
import { motion, AnimatePresence } from "framer-motion"
import { useSelector, useDispatch } from "react-redux"
import { RootState, AppDispatch } from "@/store"
import ChatWindow from "../components/ChatWindow"
import { toast } from "sonner"
import socketService from "@/services/socket"
import { onMessageListener, requestForToken } from "@/services/firebase"
import { getProfile } from "@/store/slices/authSlice"

const STATUS_STEPS = [
    { key: "pending", label: "Order Placed", icon: Package, description: "Waiting for restaurant to confirm" },
    { key: "confirmed", label: "Confirmed", icon: CheckCircle2, description: "Restaurant has accepted your order" },
    { key: "preparing", label: "Preparing", icon: Clock, description: "Your food is being cooked" },
    { key: "out_for_delivery", label: "Out for Delivery", icon: Truck, description: "Rider is bringing your meal" },
    { key: "delivered", label: "Delivered", icon: Bike, description: "Enjoy your food!" },
]

export default function OrderTrackingPage() {
    const { id } = useParams()
    const navigate = useNavigate()
    const [order, setOrder] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [isChatOpen, setIsChatOpen] = useState(false)
    const { user } = useSelector((state: RootState) => state.auth)
    const dispatch = useDispatch<AppDispatch>()

    useEffect(() => {
        const fetchOrder = async () => {
            try {
                setLoading(true)
                const res = await api.get(`/orders/${id}`)
                if (res.data.success) {
                    setOrder(res.data.data)
                } else {
                    setError("Order not found")
                }
            } catch (err: any) {
                setError(err.response?.data?.message || "Failed to load order")
            } finally {
                setLoading(false)
            }
        }

        if (id) fetchOrder()
    }, [id])

    useEffect(() => {
        if (!id || !order) return;

        // Stop polling if order is in a final state
        if (["delivered", "cancelled", "rejected", "refunded"].includes(order.status)) {
            return;
        }

        const pollStatus = setInterval(async () => {
            try {
                const res = await api.get(`/orders/${id}`);
                if (res.data.success) {
                    const newOrder = res.data.data;
                    
                    // If status changed to delivered, refresh profile for points
                    if (newOrder.status === "delivered" && order.status !== "delivered") {
                        toast.success("Order delivered! Points awarded.");
                        dispatch(getProfile());
                    }
                    
                    setOrder(newOrder);

                    // Clear interval if order reaches final state
                    if (["delivered", "cancelled", "rejected", "refunded"].includes(newOrder.status)) {
                        clearInterval(pollStatus);
                    }
                }
            } catch (err) {
                console.error("Polling error:", err);
            }
        }, 15000); // Poll every 15 seconds

        return () => clearInterval(pollStatus);
    }, [id, order?.status, dispatch]);

    useEffect(() => {
        if (!order) return;

        // Firebase Push Notification Listener
        let unsubscribeFirebase: (() => void) | undefined;
        requestForToken().then(() => {
            unsubscribeFirebase = onMessageListener((payload: any) => {
                if (payload.data?.type === "RIDER_ARRIVED" && payload.data?.orderId === order._id) {
                    toast.success("🚚 " + (payload.notification?.body || "Rider has arrived! Please come outside."), { duration: 10000 });
                    // Play official arrival sound
                    const audio = new Audio("/sounds/arrival.mp3");
                    audio.play().catch(e => {
                        console.warn("🔊 Local sound bit missing, falling back to CDN:", e);
                        new Audio("https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3").play();
                    });
                    
                    if ('speechSynthesis' in window) {
                        const utterance = new SpeechSynthesisUtterance("Rider has arrived! Please come outside.");
                        window.speechSynthesis.speak(utterance);
                    }
                }
            });
        });
        // Socket.IO Listener (Fallback/Realtime for web)
        const socket = socketService.connect();
        
        if (socket) {
            // 1. Rider Arrival Listener
            socket.on("riderArrived", (data: { orderId: string }) => {
                if (data.orderId === order._id) {
                    toast.success("🚚 Rider has arrived! Please come outside.", { duration: 10000 });
                    try {
                        const audio = new Audio("https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3");
                        audio.play().catch(e => console.warn("Sound play failed:", e));
                    } catch (e) {
                        console.error("Audio error:", e);
                    }
                    
                    if ('speechSynthesis' in window) {
                        const utterance = new SpeechSynthesisUtterance("Rider has arrived! Please come outside.");
                        window.speechSynthesis.speak(utterance);
                    }
                }
            });

            // 2. Real-time Status Update Listener (for all status changes)
            socket.on("orderStatusUpdated", (updatedOrder: any) => {
                if (updatedOrder._id === order._id) {
                    const oldStatus = order.status;
                    const newStatus = updatedOrder.status;

                    if (oldStatus !== newStatus) {
                        setOrder(updatedOrder);

                        // Speak the status change
                        if ('speechSynthesis' in window) {
                            const statusLabels: { [key: string]: string } = {
                                confirmed: "Order confirmed by the restaurant.",
                                preparing: "Your order is now being prepared.",
                                ready: "Order is ready for pickup or delivery.",
                                out_for_delivery: "Your order is out for delivery! A rider is bringing your meal.",
                                on_the_way: "Your rider is on the way.",
                                delivered: "Order delivered! Enjoy your meal.",
                                cancelled: "Order was unfortunately cancelled."
                            };

                            const speakText = statusLabels[newStatus] || `Order status updated to ${newStatus.replace(/_/g, " ")}.`;
                            const utterance = new SpeechSynthesisUtterance(speakText);
                            window.speechSynthesis.speak(utterance);
                            toast.info(speakText);
                        }

                        // Stop polling if order reached final state
                        if (["delivered", "cancelled", "rejected", "refunded"].includes(newStatus)) {
                            if (newStatus === "delivered") {
                                dispatch(getProfile());
                            }
                        }
                    }
                }
            });
        }

        return () => {
            if (unsubscribeFirebase) unsubscribeFirebase();
            const s = socketService.getSocket();
            if (s) {
                s.off("riderArrived");
                s.off("orderStatusUpdated");
            }
        };
    }, [order?._id, order?.status, dispatch]);

    if (loading) return (
        <div className="flex h-screen items-center justify-center bg-slate-50">
            <div className="flex flex-col items-center gap-4">
                <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
                <p className="text-slate-500 font-medium">Getting your order status...</p>
            </div>
        </div>
    )

    if (error || !order) return (
        <div className="flex flex-col h-screen items-center justify-center p-6 text-center bg-slate-50">
            <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mb-6">
                <AlertCircle className="w-10 h-10 text-red-500" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Order Not Found</h2>
            <p className="text-slate-500 mb-8 max-w-xs">{error || "We couldn't find the order you're looking for."}</p>
            <Button onClick={() => navigate(-1)} className="rounded-full px-8">Go Back</Button>
        </div>
    )

    const currentStatusIndex = STATUS_STEPS.findIndex(step => step.key === order.status)

    return (
        <div className="min-h-screen bg-slate-50 pb-24">
            {/* Header */}
            <header className="bg-white/80 backdrop-blur-md border-b sticky top-0 z-50 px-4 py-4 flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-full">
                    <ArrowLeft className="w-5 h-5" />
                </Button>
                <div>
                    <h1 className="font-bold text-lg">Delivery Status</h1>
                    <p className="text-xs text-slate-500 font-mono uppercase tracking-widest">#{order.orderNumber || order._id.slice(-8)}</p>
                </div>
            </header>

            <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
                {/* Status Dashboard */}
                <Card className="border-0 shadow-xl shadow-blue-500/5 bg-white overflow-hidden rounded-3xl">
                    <CardHeader className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white p-8">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="text-blue-100 text-xs font-bold uppercase tracking-[0.2em] mb-2">Current Status</p>
                                <CardTitle className="text-4xl font-black capitalize">
                                    {order.status.replace(/_/g, " ")}
                                </CardTitle>
                            </div>
                            <div className="bg-white/20 p-4 rounded-3xl backdrop-blur-md">
                                <Bike className="w-8 h-8 text-white" />
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-8">
                        <div className="relative space-y-8">
                            {/* Vertical Line */}
                            <div className="absolute left-[19px] top-2 bottom-2 w-0.5 bg-slate-100" />

                            {STATUS_STEPS.map((step, index) => {
                                const isCompleted = index <= currentStatusIndex
                                const isCurrent = index === currentStatusIndex

                                return (
                                    <div key={step.key} className="flex gap-6 relative group">
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 z-10 ${isCompleted ? "bg-blue-600 shadow-lg shadow-blue-500/40" : "bg-slate-100"
                                            }`}>
                                            {isCompleted ? (
                                                <CheckCircle2 className="w-5 h-5 text-white" />
                                            ) : (
                                                <step.icon className="w-5 h-5 text-slate-300" />
                                            )}
                                        </div>
                                        <div>
                                            <h3 className={`font-bold text-base ${isCompleted ? "text-slate-900" : "text-slate-300"}`}>
                                                {step.label}
                                            </h3>
                                            <p className={`text-sm ${isCurrent ? "text-slate-500" : isCompleted ? "text-slate-400" : "text-slate-300"}`}>
                                                {step.description}
                                            </p>
                                        </div>
                                        {isCurrent && (
                                            <div className="absolute -left-1 -top-1 w-12 h-12 rounded-full border-2 border-blue-500 animate-ping opacity-20" />
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    </CardContent>
                </Card>

                {/* Rider Info & Chat */}
                {order.assignedDriver && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <Card className="border-0 shadow-xl shadow-blue-500/5 bg-white rounded-3xl p-6">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center">
                                        <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-lg">
                                            <Bike className="w-7 h-7" />
                                        </div>
                                    </div>
                                    <div>
                                        <p className="text-xs text-blue-600 font-bold uppercase tracking-widest mb-1">Your Rider</p>
                                        <p className="text-xl font-black text-slate-900">{order.assignedDriver.name}</p>
                                    </div>
                                </div>
                                <div className="flex gap-3">
                                    <Button
                                        onClick={() => setIsChatOpen(true)}
                                        className="rounded-2xl bg-blue-600 hover:bg-blue-700 h-14 px-6 flex items-center gap-3 shadow-lg shadow-blue-500/25"
                                    >
                                        <MessageSquare className="w-5 h-5" />
                                        <span className="font-bold">Live Chat</span>
                                    </Button>
                                    {order.assignedDriver.phone && (
                                        <a
                                            href={`tel:${order.assignedDriver.phone}`}
                                            className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-colors"
                                        >
                                            <Phone className="w-5 h-5" />
                                        </a>
                                    )}
                                </div>
                            </div>
                        </Card>
                    </motion.div>
                )}

                {/* Delivery Address */}
                <Card className="border-0 shadow-lg shadow-blue-500/5 bg-white rounded-3xl p-6">
                    <div className="flex items-start gap-4">
                        <div className="p-3 bg-red-50 rounded-2xl text-red-500">
                            <MapPin className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-1">Delivery Address</p>
                            <p className="font-bold text-slate-900">{order.deliveryAddress.street}</p>
                            <p className="text-sm text-slate-500">{order.deliveryAddress.city}</p>
                        </div>
                    </div>
                </Card>
            </main>

            {/* Chat Overlay */}
            <AnimatePresence>
                {isChatOpen && user && order && (
                    <ChatWindow
                        orderId={order._id}
                        userId={user._id || (user as any).id}
                        userName={user.name}
                        userRole="customer"
                        onClose={() => setIsChatOpen(false)}
                    />
                )}
            </AnimatePresence>
        </div>
    )
}

function AlertCircle(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" x2="12" y1="8" y2="12" />
            <line x1="12" x2="12.01" y1="16" y2="16" />
        </svg>
    )
}
