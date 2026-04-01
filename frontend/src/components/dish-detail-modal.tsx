"use client"

import React, { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
    X, Star, Clock, ShoppingCart,
    MessageSquare, Send, CheckCircle2,
    AlertCircle, ShieldCheck
} from "lucide-react"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { addToCartServer } from "@/store/slices/cartSlice"
import api from "@/services/api"
import type { MenuItem, Review } from "@/types"
import { toast } from "sonner"

interface DishDetailModalProps {
    dish: MenuItem | null
    isOpen: boolean
    onClose: () => void
}

export function DishDetailModal({ dish, isOpen, onClose }: DishDetailModalProps) {
    const dispatch = useAppDispatch()
    const { user, isAuthenticated } = useAppSelector((state) => state.auth)
    const [reviews, setReviews] = useState<Review[]>([])
    const [loadingReviews, setLoadingReviews] = useState(false)
    const [newRating, setNewRating] = useState(5)
    const [newComment, setNewComment] = useState("")
    const [submittingReview, setSubmittingReview] = useState(false)
    const [activeTab, setActiveTab] = useState<"details" | "reviews">("details")

    useEffect(() => {
        if (isOpen && dish) {
            fetchReviews()
            setActiveTab("details")
        }
    }, [isOpen, dish])

    const fetchReviews = async () => {
        if (!dish) return
        setLoadingReviews(true)
        try {
            const response = await api.get(`/reviews/${dish._id}`)
            if (response.data.success) {
                setReviews(response.data.data)
            }
        } catch (error) {
            console.error("Failed to fetch reviews:", error)
        } finally {
            setLoadingReviews(false)
        }
    }

    const handleAddToCart = async () => {
        if (!dish) return
        try {
            const restaurantId = typeof dish.restaurant === "object" ? dish.restaurant._id : dish.restaurant
            await dispatch(
                addToCartServer({
                    menuItemId: dish._id,
                    quantity: 1,
                    restaurantId: restaurantId as string,
                })
            ).unwrap()
            toast.success(`${dish.name} added to cart!`)
        } catch (error) {
            toast.error("Failed to add to cart")
        }
    }

    const handleSubmitReview = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!isAuthenticated) {
            toast.error("Please login to leave a review")
            return
        }
        if (!newComment.trim()) return

        setSubmittingReview(true)
        try {
            const response = await api.post("/reviews", {
                menuItemId: dish?._id,
                rating: newRating,
                comment: newComment
            })

            if (response.data.success) {
                toast.success("Review submitted! Thank you.")
                setNewComment("")
                setNewRating(5)
                fetchReviews()
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to submit review")
        } finally {
            setSubmittingReview(false)
        }
    }

    const getImageUrl = (item: MenuItem) => {
        if (item.images && item.images.length > 0) {
            const imgPath = item.images[0]
            if (imgPath.startsWith("http")) return imgPath
            const backendUrl = import.meta.env.VITE_API_URL?.replace("/api", "") || "http://localhost:5000"
            return `${backendUrl}/${imgPath.replace(/\\/g, "/")}`
        }
        return item.image || "/placeholder.svg"
    }

    if (!dish) return null

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent aria-describedby={undefined} className="max-w-4xl p-0 overflow-hidden bg-white border-none shadow-2xl sm:rounded-3xl">
                <div className="flex flex-col md:flex-row h-full max-h-[90vh]">
                    {/* Left: Image & Quick Info */}
                    <div className="md:w-1/2 relative h-[300px] md:h-auto">
                        <img
                            src={getImageUrl(dish)}
                            alt={dish.name}
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

                        <div className="absolute top-4 left-4 flex gap-2">
                            {dish.isDeal && (
                                <Badge className="bg-red-600 text-white border-none px-3 py-1 font-bold">
                                    🔥 HOT DEAL
                                </Badge>
                            )}
                            {dish.isPopular && (
                                <Badge className="bg-amber-500 text-white border-none px-3 py-1 font-bold">
                                    ⭐ POPULAR
                                </Badge>
                            )}
                        </div>

                        <div className="absolute bottom-6 left-6 text-white">
                            <h2 className="text-3xl font-black uppercase tracking-tighter drop-shadow-md">
                                {dish.name}
                            </h2>
                            <div className="flex items-center gap-3 mt-1">
                                <div className="flex items-center text-amber-400">
                                    {[...Array(5)].map((_, i) => (
                                        <Star key={i} className={`w-4 h-4 ${i < Math.round(dish.rating?.average || 0) ? 'fill-current' : 'text-gray-400'}`} />
                                    ))}
                                    <span className="ml-2 text-sm font-bold text-white">
                                        {dish.rating?.average.toFixed(1) || "New"}
                                    </span>
                                </div>
                                <span className="text-white/80 text-sm font-medium">
                                    • {dish.rating?.count || 0} reviews
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Right: Details & Reviews */}
                    <div className="md:w-1/2 flex flex-col bg-white">
                        <div className="p-6 flex-1 overflow-y-auto">
                            {/* Tabs */}
                            <div className="flex bg-gray-100 p-1 rounded-xl mb-6">
                                <button
                                    onClick={() => setActiveTab("details")}
                                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === "details" ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
                                >
                                    Details
                                </button>
                                <button
                                    onClick={() => setActiveTab("reviews")}
                                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === "reviews" ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
                                >
                                    Reviews ({reviews.length})
                                </button>
                            </div>

                            <AnimatePresence mode="wait">
                                {activeTab === "details" ? (
                                    <motion.div
                                        key="details"
                                        initial={{ opacity: 0, x: 10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: -10 }}
                                        className="space-y-6"
                                    >
                                        <div>
                                            <h4 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-2">Description</h4>
                                            <p className="text-gray-600 leading-relaxed font-medium">
                                                {dish.description}
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100">
                                                <div className="flex items-center gap-2 text-amber-700 mb-1">
                                                    <Clock className="w-4 h-4" />
                                                    <span className="text-xs font-black uppercase">Delivery Time</span>
                                                </div>
                                                <span className="text-lg font-black text-gray-900">{dish.preparationTime || "25-30 mins"}</span>
                                            </div>
                                            <div className="bg-green-50 p-4 rounded-2xl border border-green-100">
                                                <div className="flex items-center gap-2 text-green-700 mb-1">
                                                    <ShieldCheck className="w-4 h-4" />
                                                    <span className="text-xs font-black uppercase">Dietary</span>
                                                </div>
                                                <span className="text-lg font-black text-gray-900">
                                                    {dish.dietaryTags?.[0] || "Standard"}
                                                </span>
                                            </div>
                                        </div>

                                        {dish.ingredients && dish.ingredients.length > 0 && (
                                            <div>
                                                <h4 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-3">What's Inside</h4>
                                                <div className="flex flex-wrap gap-2">
                                                    {dish.ingredients.map((ing, i) => (
                                                        <span key={i} className="px-3 py-1 bg-gray-100 text-gray-700 text-xs font-bold rounded-full border border-gray-200">
                                                            + {ing}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </motion.div>
                                ) : (
                                    <motion.div
                                        key="reviews"
                                        initial={{ opacity: 0, x: 10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: -10 }}
                                        className="space-y-6"
                                    >
                                        {/* Review Form */}
                                        {isAuthenticated ? (
                                            <form onSubmit={handleSubmitReview} className="bg-gray-50 p-4 rounded-2xl border border-gray-200">
                                                <h5 className="text-sm font-black text-gray-900 mb-3">Add Your Review</h5>
                                                <div className="flex gap-1 mb-3">
                                                    {[1, 2, 3, 4, 5].map((star) => (
                                                        <button
                                                            key={star}
                                                            type="button"
                                                            onClick={() => setNewRating(star)}
                                                            className={`transition-all ${star <= newRating ? 'text-amber-500' : 'text-gray-300'}`}
                                                        >
                                                            <Star className={`w-6 h-6 ${star <= newRating ? 'fill-current' : ''}`} />
                                                        </button>
                                                    ))}
                                                </div>
                                                <Textarea
                                                    placeholder="Tell us what you loved... 😋"
                                                    value={newComment}
                                                    onChange={(e) => setNewComment(e.target.value)}
                                                    className="bg-white border-gray-200 mb-3 rounded-xl min-h-[80px]"
                                                />
                                                <Button
                                                    disabled={submittingReview || !newComment.trim()}
                                                    className="w-full bg-gray-900 hover:bg-black text-white rounded-xl h-10 font-bold"
                                                >
                                                    {submittingReview ? "Submitting..." : "Submit Review"}
                                                </Button>
                                            </form>
                                        ) : (
                                            <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 text-center">
                                                <p className="text-sm font-bold text-amber-800">Please login to write a review! ⭐</p>
                                            </div>
                                        )}

                                        {/* Review List */}
                                        <div className="space-y-4">
                                            {loadingReviews ? (
                                                <div className="flex justify-center p-8">
                                                    <div className="w-6 h-6 border-4 border-amber-600 border-t-transparent rounded-full animate-spin" />
                                                </div>
                                            ) : reviews.length > 0 ? (
                                                reviews.map((rev) => (
                                                    <div key={rev._id} className="border-b border-gray-100 pb-4 last:border-0">
                                                        <div className="flex justify-between items-start mb-1">
                                                            <span className="font-black text-gray-900 text-sm uppercase tracking-tight">{rev.userName}</span>
                                                            <div className="flex gap-0.5 text-amber-500">
                                                                {[...Array(5)].map((_, i) => (
                                                                    <Star key={i} className={`w-3 h-3 ${i < rev.rating ? 'fill-current' : 'text-gray-200'}`} />
                                                                ))}
                                                            </div>
                                                        </div>
                                                        <p className="text-gray-600 text-sm leading-relaxed">{rev.comment}</p>
                                                        <span className="text-[10px] text-gray-400 font-bold">{new Date(rev.createdAt).toLocaleDateString()}</span>
                                                    </div>
                                                ))
                                            ) : (
                                                <div className="text-center py-8 text-gray-400">
                                                    <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-20" />
                                                    <p className="text-sm font-bold">No reviews yet. Be the first!</p>
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Footer: Price & Add to Cart */}
                        <div className="p-6 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                            <div className="flex flex-col">
                                <span className="text-xs font-black text-gray-400 uppercase tracking-widest">Total Price</span>
                                <div className="flex items-center gap-2">
                                    <span className="text-3xl font-black text-gray-900 tracking-tighter">Rs. {dish.price}</span>
                                    {dish.originalPrice && dish.originalPrice > dish.price && (
                                        <span className="text-sm text-gray-400 line-through font-bold">Rs. {dish.originalPrice}</span>
                                    )}
                                </div>
                            </div>
                            <Button
                                onClick={handleAddToCart}
                                className="bg-amber-600 hover:bg-amber-700 text-white rounded-2xl px-8 h-14 font-black shadow-lg shadow-amber-200 flex items-center gap-2 transform active:scale-95 transition-all text-lg"
                            >
                                <ShoppingCart className="w-5 h-5" />
                                ADD TO CART
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}
