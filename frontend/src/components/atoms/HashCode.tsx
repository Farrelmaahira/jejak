interface HashCodeProps {
  children: string
}

/* A SHA-256 hash, wrapped anywhere so it never overflows */
export default function HashCode({ children }: HashCodeProps) {
  return (
    <code className="bg-soft rounded-[0.6rem] block font-code text-[1.2rem] leading-[1.5] mt-6 wrap-anywhere py-6 px-8 [.d-integrity_&]:bg-white [.d-chain_dd_&]:mt-3 [.d-integrity_&]:text-ink">
      {children}
    </code>
  )
}
