"use client"

import React, { useState, useEffect } from "react"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { motion } from "framer-motion"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { fetchAllMenuItems } from "@/store/slices/menuSlice"
import { socketService } from "@/services/socket"
import RestaurantMenu from "@/components/restaurant-menu"
import { MenuItemModal } from "@/components/menu-item-modal"
import { Plus } from "lucide-react"
import type { Filters, MenuItem } from "@/types"

// ✅ Initial Filters
const initialFilters: Filters = {
  categories: [],
  rating: "",
  price: "",
  cuisines: []
}

export default function MenuPage() {
  const dispatch = useAppDispatch()
  const { items: menuItems, isLoading } = useAppSelector((state) => state.menu)

  // Auth check for Admin
  const authUser = useAppSelector((state) => state.auth.user)
  const isAdmin = authUser?.role === "admin" || authUser?.role === "superadmin"

  const [filters, setFilters] = useState<Filters>(initialFilters)
  const [selectedCategory, setSelectedCategory] = useState("All")
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null)

  // Categories definition
  const categories = [
    { id: "All", name: "All Items", icon: "🍽️" },
    { id: "Popular", name: "Popular", icon: "⭐" },
    { id: "Special Deals", name: "Special Deals", icon: "🔥" },
    { id: "Burgers", name: "Burgers", icon: "🍔" },
    { id: "Pizza", name: "Pizza", icon: "🍕" },
    { id: "Sides", name: "Sides", icon: "🍟" },
    { id: "Drinks", name: "Beverages", icon: "🥤" },
  ]

  // Data Loading
  useEffect(() => {
    dispatch(fetchAllMenuItems())

    const socket = socketService.connect()
    if (socket) {
      socket.on("menuItemAdded", (item: MenuItem) => {
        dispatch(fetchAllMenuItems())
      })
      socket.on("menuItemUpdated", (item: MenuItem) => {
        dispatch(fetchAllMenuItems())
      })
      socket.on("menuItemDeleted", (id: string) => {
        dispatch(fetchAllMenuItems())
      })
    }

    return () => {
      if (socket) {
        socket.off("menuItemAdded")
        socket.off("menuItemUpdated")
        socket.off("menuItemDeleted")
      }
    }
  }, [dispatch])

  const handleCategorySelect = (categoryId: string) => {
    setSelectedCategory(categoryId)
    if (categoryId === "All") {
      setFilters(prev => ({ ...prev, categories: [] }))
    } else {
      setFilters(prev => ({ ...prev, categories: [categoryId] }))
    }
  }

  const handleAddNewItem = () => {
    setEditingItem(null)
    setIsModalOpen(true)
  }

  const handleEditItem = (item: MenuItem) => {
    setEditingItem(item)
    setIsModalOpen(true)
  }

  return (
    <div className="min-h-screen bg-gray-50/50">
      <Header />

      <main className="pt-24 pb-12">
        {/* Banner */}
        <div className="relative h-64 overflow-hidden mb-12">
          <div className="absolute inset-0 bg-amber-600">
            <div className="absolute inset-0 bg-black/20" />
            <div className="absolute inset-0 flex items-center justify-center text-center px-4">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-3xl"
              >
                <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">Discover Our Delicious Menu</h1>
                <p className="text-amber-100 text-lg">From juicy burgers to authentic pizzas, we have it all.</p>
              </motion.div>
            </div>
          </div>
        </div>

        {/* Content */}
        <section className="py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-8">
              {/* Category Bar */}
              <div className="flex items-center gap-4 overflow-x-auto pb-4 scrollbar-hide">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => handleCategorySelect(cat.id)}
                    className={`flex items-center gap-2 px-6 py-3 rounded-2xl whitespace-nowrap transition-all ${
                      selectedCategory === cat.id
                        ? "bg-amber-600 text-white shadow-lg"
                        : "bg-white text-gray-700 hover:bg-amber-50"
                    }`}
                  >
                    <span>{cat.icon}</span>
                    <span className="font-semibold">{cat.name}</span>
                  </button>
                ))}

                {isAdmin && (
                  <button
                    onClick={handleAddNewItem}
                    className="ml-auto flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-2xl shadow-lg hover:bg-blue-700 transition-all font-bold"
                  >
                    <Plus size={20} />
                    <span>Add New Item</span>
                  </button>
                )}
              </div>

              {/* Main Menu Area */}
              <div className="flex-1">
                <RestaurantMenu
                  filters={filters}
                  onEdit={isAdmin ? handleEditItem : undefined}
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {/* Admin Modals */}
      <MenuItemModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={() => dispatch(fetchAllMenuItems())}
        editingItem={editingItem}
        restaurantId=""
      />
    </div>
  )
}
