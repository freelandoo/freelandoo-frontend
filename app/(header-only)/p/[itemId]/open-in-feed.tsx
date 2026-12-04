"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"

/** Leva o link compartilhado (/p/<id>) ao feed com o post em primeiro. */
export function OpenInFeed({ postId }: { postId: string }) {
  const router = useRouter()
  useEffect(() => {
    router.replace(`/feed?post=${encodeURIComponent(postId)}`)
  }, [postId, router])
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0804] text-white/60 md:left-[80px]">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  )
}
