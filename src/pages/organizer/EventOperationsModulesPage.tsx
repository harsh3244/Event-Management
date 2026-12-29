import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Boxes,
  DollarSign,
  Handshake,
  Image,
  Settings,
  Trash2,
  Truck,
  Utensils,
  CheckCircle2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/feedback'
import { Input, Label, Select } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { deleteEventByOwner, updateEventFields } from '@/services/events'
import { subscribeEventCollection } from '@/services/modules'
import { subscribeEventRegistrations } from '@/services/registrations'
import { safeImageUrl } from '@/lib/utils'
import { EventAdminLayout, useOrganizerEventContext } from './EventAdminLayout'
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { EventModulesConfig, RegistrationRecord } from '@/types'

export function EventOperationsModulesPage() {
  const { eventId, event, member, loading } = useOrganizerEventContext()
  const [tab, setTab] = useState<'budget' | 'sponsors' | 'inventory' | 'coupons' | 'travel' | 'gallery'>('budget')

  const [expenses, setExpenses] = useState<Array<{ id: string; title: string; category: string; estimatedAmount: number; actualAmount: number; status: string }>>([])
  const [sponsors, setSponsors] = useState<Array<{ id: string; name: string; tier: string; commitmentAmount: number; deliverables: string }>>([])
  const [inventory, setInventory] = useState<Array<{ id: string; name: string; totalQty: number; issuedQty: number; damagedQty: number; assignedTo: string }>>([])
  const [coupons, setCoupons] = useState<Array<{ id: string; regId: string; mealType: string; day: string; redeemed: boolean }>>([])
  const [travel, setTravel] = useState<Array<{ id: string; pickupPoint: string; roomAllocation: string; notes: string }>>([])
  const [gallery, setGallery] = useState<Array<{ id: string; url: string; caption: string; category: string; visibility: string }>>([])
  const [regs, setRegs] = useState<RegistrationRecord[]>([])

  const [expForm, setExpForm] = useState({ title: '', category: 'Venue', estimatedAmount: 0, actualAmount: 0 })
  const [sponForm, setSponForm] = useState({ name: '', tier: 'Gold', commitmentAmount: 0, deliverables: '' })
  const [invForm, setInvForm] = useState({ name: '', totalQty: 1, assignedTo: '' })
  const [couponRegId, setCouponRegId] = useState('')
  const [couponMeal, setCouponMeal] = useState<'breakfast' | 'lunch' | 'dinner'>('lunch')
  const [travelForm, setTravelForm] = useState({ pickupPoint: '', roomAllocation: '', notes: '' })
  const [galForm, setGalForm] = useState({ url: '', caption: '', category: 'Highlights', visibility: 'public' })

  useEffect(() => {
    if (!eventId) return
    const unsubs = [
      subscribeEventCollection<any>(eventId, 'expenses', setExpenses),
      subscribeEventCollection<any>(eventId, 'sponsors', setSponsors),
      subscribeEventCollection<any>(eventId, 'inventory', setInventory),
      subscribeEventCollection<any>(eventId, 'coupons', setCoupons),
      subscribeEventCollection<any>(eventId, 'travel', setTravel),
      subscribeEventCollection<any>(eventId, 'gallery', setGallery),
      subscribeEventRegistrations(eventId, setRegs),
    ]
    return () => unsubs.forEach((u) => u())
  }, [eventId])

  const addItem = async (col: string, data: Record<string, unknown>, onDone: () => void) => {
    await addDoc(collection(db, 'events', eventId, col), { ...data, createdAt: serverTimestamp() })
    onDone()
    toast.success('Record saved')
  }

  const redeemCoupon = async (couponId: string, redeemed: boolean) => {
    if (redeemed) {
      toast.error('Duplicate redemption blocked: coupon already redeemed!')
      return
    }
    await updateDoc(doc(db, 'events', eventId, 'coupons', couponId), {
      redeemed: true,
      redeemedAt: new Date().toISOString(),
    })
    toast.success('Meal coupon redeemed!')
  }

  return (
    <EventAdminLayout event={event} member={member} loading={loading}>
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['budget', 'Budget & Expenses', DollarSign],
              ['sponsors', 'Sponsors', Handshake],
              ['inventory', 'Inventory', Boxes],
              ['coupons', 'Food Coupons', Utensils],
              ['travel', 'Travel & Stay', Truck],
              ['gallery', 'Gallery', Image],
            ] as const
          ).map(([k, label, Icon]) => (
            <Button
              key={k}
              size="sm"
              variant={tab === k ? 'default' : 'outline'}
              onClick={() => setTab(k)}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Button>
          ))}
        </div>

        {tab === 'budget' && (
          <Card>
            <CardHeader>
              <CardTitle>Budget vs Actual Expenses</CardTitle>
              <CardDescription>
                Estimated: ₹{expenses.reduce((s, e) => s + Number(e.estimatedAmount || 0), 0)} ·
                Actual: ₹{expenses.reduce((s, e) => s + Number(e.actualAmount || 0), 0)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  addItem('expenses', { ...expForm, status: 'approved' }, () =>
                    setExpForm({ title: '', category: 'Venue', estimatedAmount: 0, actualAmount: 0 }),
                  )
                }}
                className="grid gap-2 sm:grid-cols-5"
              >
                <Input
                  required
                  placeholder="Expense item"
                  value={expForm.title}
                  onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
                />
                <Input
                  placeholder="Category"
                  value={expForm.category}
                  onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                />
                <Input
                  type="number"
                  placeholder="Estimated"
                  value={expForm.estimatedAmount}
                  onChange={(e) => setExpForm({ ...expForm, estimatedAmount: Number(e.target.value) })}
                />
                <Input
                  type="number"
                  placeholder="Actual"
                  value={expForm.actualAmount}
                  onChange={(e) => setExpForm({ ...expForm, actualAmount: Number(e.target.value) })}
                />
                <Button type="submit">Add Expense</Button>
              </form>
              <div className="space-y-2">
                {expenses.map((ex) => (
                  <div key={ex.id} className="flex justify-between rounded-lg border p-3 text-sm">
                    <span>
                      <strong>{ex.title}</strong> ({ex.category})
                    </span>
                    <span>
                      Est ₹{ex.estimatedAmount} · Act ₹{ex.actualAmount}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {tab === 'sponsors' && (
          <Card>
            <CardHeader>
              <CardTitle>Sponsorship Management</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  addItem('sponsors', sponForm, () =>
                    setSponForm({ name: '', tier: 'Gold', commitmentAmount: 0, deliverables: '' }),
                  )
                }}
                className="grid gap-2 sm:grid-cols-5"
              >
                <Input
                  required
                  placeholder="Sponsor name"
                  value={sponForm.name}
                  onChange={(e) => setSponForm({ ...sponForm, name: e.target.value })}
                />
                <Input
                  placeholder="Tier (Gold/Silver)"
                  value={sponForm.tier}
                  onChange={(e) => setSponForm({ ...sponForm, tier: e.target.value })}
                />
                <Input
                  type="number"
                  placeholder="Amount"
                  value={sponForm.commitmentAmount}
                  onChange={(e) =>
                    setSponForm({ ...sponForm, commitmentAmount: Number(e.target.value) })
                  }
                />
                <Input
                  placeholder="Deliverables"
                  value={sponForm.deliverables}
                  onChange={(e) => setSponForm({ ...sponForm, deliverables: e.target.value })}
                />
                <Button type="submit">Add Sponsor</Button>
              </form>
              {sponsors.map((s) => (
                <div key={s.id} className="flex justify-between rounded-lg border p-3 text-sm">
                  <span>
                    <strong>{s.name}</strong> ({s.tier}) — {s.deliverables}
                  </span>
                  <Badge>₹{s.commitmentAmount}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {tab === 'inventory' && (
          <Card>
            <CardHeader>
              <CardTitle>Inventory & Equipment Master</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  addItem('inventory', { ...invForm, issuedQty: 0, damagedQty: 0 }, () =>
                    setInvForm({ name: '', totalQty: 1, assignedTo: '' }),
                  )
                }}
                className="grid gap-2 sm:grid-cols-4"
              >
                <Input
                  required
                  placeholder="Equipment item"
                  value={invForm.name}
                  onChange={(e) => setInvForm({ ...invForm, name: e.target.value })}
                />
                <Input
                  type="number"
                  min={1}
                  placeholder="Quantity"
                  value={invForm.totalQty}
                  onChange={(e) => setInvForm({ ...invForm, totalQty: Number(e.target.value) })}
                />
                <Input
                  placeholder="Assigned staff"
                  value={invForm.assignedTo}
                  onChange={(e) => setInvForm({ ...invForm, assignedTo: e.target.value })}
                />
                <Button type="submit">Add Item</Button>
              </form>
              {inventory.map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span>
                    <strong>{item.name}</strong> · Total: {item.totalQty} · Assigned: {item.assignedTo || 'Unassigned'}
                  </span>
                  <Badge variant="outline">Issued: {item.issuedQty}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {tab === 'coupons' && (
          <Card>
            <CardHeader>
              <CardTitle>Food & Meal Coupons (Duplicate Redemption Guard)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const r = regs.find((x) => x.id === couponRegId)
                  if (!r) return
                  addItem(
                    'coupons',
                    {
                      regId: r.registrationId,
                      uid: r.uid,
                      mealType: couponMeal,
                      day: 'Day 1',
                      redeemed: false,
                    },
                    () => setCouponRegId(''),
                  )
                }}
                className="grid gap-2 sm:grid-cols-3"
              >
                <Select value={couponRegId} onChange={(e) => setCouponRegId(e.target.value)}>
                  <option value="">Select Approved Participant</option>
                  {regs
                    .filter((r) => r.status === 'approved')
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.registrationId})
                      </option>
                    ))}
                </Select>
                <Select
                  value={couponMeal}
                  onChange={(e) => setCouponMeal(e.target.value as typeof couponMeal)}
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                </Select>
                <Button type="submit">Issue Coupon</Button>
              </form>
              {coupons.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span>
                    <code>{c.regId}</code> · <span className="capitalize">{c.mealType}</span> ({c.day})
                  </span>
                  <Button
                    size="sm"
                    variant={c.redeemed ? 'outline' : 'default'}
                    onClick={() => redeemCoupon(c.id, c.redeemed)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {c.redeemed ? 'Redeemed' : 'Redeem'}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {tab === 'travel' && (
          <Card>
            <CardHeader>
              <CardTitle>Accommodation & Transport Allocations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  addItem('travel', travelForm, () =>
                    setTravelForm({ pickupPoint: '', roomAllocation: '', notes: '' }),
                  )
                }}
                className="grid gap-2 sm:grid-cols-4"
              >
                <Input
                  required
                  placeholder="Pickup Point / Hostel Block"
                  value={travelForm.pickupPoint}
                  onChange={(e) => setTravelForm({ ...travelForm, pickupPoint: e.target.value })}
                />
                <Input
                  placeholder="Room Allocation"
                  value={travelForm.roomAllocation}
                  onChange={(e) =>
                    setTravelForm({ ...travelForm, roomAllocation: e.target.value })
                  }
                />
                <Input
                  placeholder="Notes / Arrival Time"
                  value={travelForm.notes}
                  onChange={(e) => setTravelForm({ ...travelForm, notes: e.target.value })}
                />
                <Button type="submit">Add Allocation</Button>
              </form>
              {travel.map((t) => (
                <div key={t.id} className="rounded-lg border p-3 text-sm">
                  <strong>{t.pickupPoint}</strong>{' '}
                  {t.roomAllocation ? `· Room ${t.roomAllocation}` : ''}{' '}
                  {t.notes ? `· ${t.notes}` : ''}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {tab === 'gallery' && (
          <Card>
            <CardHeader>
              <CardTitle>Event Photo & Video Gallery</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  addItem('gallery', { ...galForm, moderated: true }, () =>
                    setGalForm({ url: '', caption: '', category: 'Highlights', visibility: 'public' }),
                  )
                }}
                className="grid gap-2 sm:grid-cols-4"
              >
                <Input
                  required
                  type="url"
                  placeholder="Image / Video URL"
                  value={galForm.url}
                  onChange={(e) => setGalForm({ ...galForm, url: e.target.value })}
                />
                <Input
                  placeholder="Caption"
                  value={galForm.caption}
                  onChange={(e) => setGalForm({ ...galForm, caption: e.target.value })}
                />
                <Select
                  value={galForm.visibility}
                  onChange={(e) => setGalForm({ ...galForm, visibility: e.target.value })}
                >
                  <option value="public">Public</option>
                  <option value="participants">Participants Only</option>
                </Select>
                <Button type="submit">Add Media</Button>
              </form>
              <div className="grid gap-3 sm:grid-cols-3">
                {gallery.map((g) => {
                  const imgSrc = safeImageUrl(g.url)
                  return (
                    <div key={g.id} className="overflow-hidden rounded-lg border">
                      {imgSrc && <img src={imgSrc} alt={g.caption} className="h-32 w-full object-cover" />}
                      <div className="p-2 text-xs">
                        <p className="font-medium">{g.caption}</p>
                        <Badge variant="outline" className="mt-1">
                          {g.visibility}
                        </Badge>
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </EventAdminLayout>
  )
}

export function EventSettingsPage() {
  const { eventId, event, member, isSuperAdmin, loading, reload } = useOrganizerEventContext()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [title, setTitle] = useState(event?.title || '')
  const [capacity, setCapacity] = useState(event?.capacity || 0)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [modules, setModules] = useState<EventModulesConfig>(
    event?.modules || {
      slots: true,
      venueMap: true,
      hackathon: false,
      workshop: false,
      grievances: true,
      certificates: true,
      budget: false,
      sponsors: false,
      inventory: false,
      foodCoupons: false,
      accommodation: false,
      gallery: true,
    },
  )

  useEffect(() => {
    if (event) {
      setTitle(event.title)
      setCapacity(event.capacity)
      if (event.modules) setModules(event.modules)
    }
  }, [event])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    await updateEventFields(eventId, { title, capacity: Number(capacity) || 0, modules })
    toast.success('Event settings updated!')
    reload()
  }

  const canDelete = isSuperAdmin || member?.roleId === 'owner'

  return (
    <EventAdminLayout event={event} member={member} loading={loading}>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-primary" />
              Event Settings & Module Configuration
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Event Title</Label>
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Capacity (0 = unlimited)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                  />
                </div>
              </div>
              <div>
                <Label className="mb-2 block">Enabled Modules</Label>
                <div className="grid gap-2 sm:grid-cols-3">
                  {(Object.keys(modules) as Array<keyof EventModulesConfig>).map((k) => (
                    <label key={k} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                      <span className="capitalize">{k}</span>
                      <input
                        type="checkbox"
                        checked={modules[k]}
                        onChange={(e) => setModules({ ...modules, [k]: e.target.checked })}
                      />
                    </label>
                  ))}
                </div>
              </div>
              <Button type="submit">Save Settings</Button>
            </form>
          </CardContent>
        </Card>

        {canDelete && (
          <Card className="border-destructive/30">
            <CardHeader>
              <CardTitle className="text-base text-destructive">Delete Event</CardTitle>
              <CardDescription>
                Permanently remove this event from public discovery and organizer workspace.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" />
                Delete Event
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        destructive
        loading={deleting}
        title="Delete this event permanently?"
        description="This removes the event document and its public listing. This action cannot be undone."
        confirmLabel="Delete Event"
        onConfirm={async () => {
          if (!user) return
          setDeleting(true)
          try {
            await deleteEventByOwner(eventId, event?.ownerUid || user.uid)
            toast.success('Event deleted')
            navigate('/organizer/events')
          } catch (err) {
            toast.error((err as Error).message)
          } finally {
            setDeleting(false)
          }
        }}
      />
    </EventAdminLayout>
  )
}
