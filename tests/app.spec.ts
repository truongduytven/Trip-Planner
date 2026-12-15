import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function sample(p: Page) {
  await p.goto('/')
  await button(p, 'Dùng bản mẫu Đà Lạt').click()
  await expect(p.locator('.activity')).toHaveCount(5)
  return p.url().split('/').at(-1)!
}
const headers = { 'X-Trip-Client': '1', 'Content-Type': 'application/json' }
// The database is shared by all browser contexts. Clean up only trips this test created.
const created = new Map<Page, Promise<string>[]>()
test.beforeEach(async ({ page }) => {
  const ids: Promise<string>[] = []
  created.set(page, ids)
  page.on('response', (res) => {
    if (res.ok() && res.request().method() === 'POST' && new URL(res.url()).pathname === '/api/trips')
      ids.push(res.json().then((row) => row.id))
  })
})
test.afterEach(async ({ page, request }) => {
  for (const id of await Promise.all(created.get(page) ?? [])) {
    await request.delete('/api/trips/' + id, { headers, data: {} })
  }
  created.delete(page)
})

async function fits(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    p.viewportSize()!.width,
  )
}
test('360 px · tạo trong ngày, nhiều ngày, tên dài, lưu hoạt động', async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 780 })
  await p.goto('/')
  const title = 'Đà Lạt cùng đại gia đình mùa hoa mai anh đào và cẩm tú cầu ở thung lũng tình yêu'
  for (const n of [1, 3]) {
    await button(p, 'Tạo chuyến đi').click()
    const modal = p.getByRole('dialog')
    await modal.getByLabel('Tên chuyến đi').fill(title)
    await modal.getByLabel('Điểm đến').fill('Đà Lạt')
    await modal.getByRole('combobox', { name: 'Thời gian' }).click()
    await p.getByRole('option', { name: n === 1 ? 'Trong ngày' : '3 ngày 2 đêm' }).click()
    await modal.getByRole('button', { name: 'Tạo chuyến đi' }).click()
    await expect(p.locator('.days button')).toHaveCount(n)
    await expect(p.locator('main h1')).toHaveText(title)
    await fits(p)
    await button(p, 'Thêm hoạt động').click()
    await modal.getByLabel('Tên hoạt động').fill(title)
    await modal.getByLabel('Khóa giờ').check()
    await modal.getByRole('button', { name: 'Thêm hoạt động' }).click()
    await expect(p.locator('.locked')).toHaveCount(1)
    await fits(p)
    await p.locator('.toolbar a').click()
    await expect(p.locator('.tripcard')).toHaveCount(n === 1 ? 1 : 2)
    await fits(p)
  }
  await p.setViewportSize({ width: 1300, height: 920 })
  await p.locator('.tripcard').first().click()
  await fits(p)
})
test('Chèn giữa hai hoạt động bằng chuột hoặc bàn phím, giữ giờ sau khi tải lại', async ({
  page: p,
}) => {
  await sample(p)
  const slots = p.locator('.insert-slot')
  await expect(slots).toHaveCount(4)
  const plus = button(p, 'Thêm hoạt động sau Ga Đà Lạt')
  await expect(plus).toHaveCSS('opacity', '0')
  await slots.nth(2).hover({ position: { x: 22, y: 16 } })
  await expect(plus).toHaveCSS('opacity', '1')
  await plus.click()
  const dialog = p.getByRole('dialog')
  await expect(dialog).toContainText('Trước Khách sạn Dalat Palace')
  await expect(dialog.getByLabel('Giờ bắt đầu', { exact: true })).toHaveValue('11:25')
  await button(p, 'Hủy').click()
  await expect(dialog).toHaveCount(0)
  await p.mouse.move(0, 0)
  await plus.focus()
  await expect(plus).toHaveCSS('opacity', '1')
  await plus.press('Enter')
  await dialog.getByLabel('Tên hoạt động').fill('Ăn trưa')
  await dialog.getByLabel('Giờ bắt đầu', { exact: true }).fill('12:00')
  await dialog.getByRole('button', { name: 'Thêm hoạt động' }).click()
  await expect(dialog).toHaveCount(0)
  const verify = async () => {
    await expect(p.locator('.eventTitle').nth(3)).toHaveText('Ăn trưa')
    await expect(p.locator('.when b')).toHaveText(['08:00', '09:00', '10:30', '12:00', '14:00', '18:00'])
    await expect(slots).toHaveCount(5)
  }
  await verify()
  await p.reload()
  await verify()
})
test.describe('Thêm nhanh trên màn hình cảm ứng', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 780 } })
  test('nút hiện sẵn, chèn đúng vị trí và mở được trường bổ sung', async ({ page: p }) => {
    await sample(p)
    const plus = button(p, 'Thêm hoạt động sau Túi Mơ To')
    await expect(plus).toHaveCSS('opacity', '1')
    await plus.tap()
    const dialog = p.getByRole('dialog')
    await expect(p.locator('.toast')).toHaveCount(0)
    await expect(dialog.getByLabel('Thời lượng')).toHaveValue('15')
    await expect(dialog.getByRole('button', { name: 'Thêm hoạt động' })).toBeInViewport({ ratio: 1 })
    await dialog.getByLabel('Tên hoạt động').fill('Nghỉ ngơi')
    await dialog.locator('summary').tap()
    await dialog.getByLabel('Địa chỉ').fill('Gần quán cà phê')
    await dialog.getByRole('button', { name: 'Thêm hoạt động' }).tap()
    await expect(p.locator('.eventTitle').nth(2)).toHaveText('Nghỉ ngơi')
    await expect(p.locator('.event').nth(2)).toContainText('Gần quán cà phê')
    await fits(p)
  })
})
test('Đà Lạt · xem trước, mở khóa, kéo thả sang ngày khác, xử lý thu hẹp lịch', async ({ page: p }) => {
  await sample(p)
  await expect(p.getByText(/Đến dự kiến 09:10/)).toBeVisible()
  await expect(p.getByText('Trễ 10 phút', { exact: true })).toBeVisible()
  await button(p, 'Dời các mục sau').click()
  await expect(p.getByRole('dialog').getByText('Trễ 10 phút')).toBeVisible()
  await button(p, 'Hủy').click()
  await button(p, 'Mở khóa giờ').first().click()
  await expect(p.locator('.locked')).toHaveCount(1)
  await button(p, 'Dời các mục sau').click()
  await button(p, 'Áp dụng').click()
  await expect(p.locator('.when b').nth(1)).toHaveText('09:10')
  const source = await p.locator('.handle').first().boundingBox()
  const target = p.locator('.days button').nth(1)
  const box = await target.boundingBox()
  await p.mouse.move(source!.x + 16, source!.y + 15)
  await p.mouse.down()
  await p.mouse.move(box!.x + 34, box!.y + 15, { steps: 25 })
  await expect(target).toHaveClass('over')
  await p.mouse.up()
  await expect(p.locator('.activity')).toHaveCount(4)
  await expect(p.locator('.eventTitle').last()).toContainText('Bánh mì')
  await expect(p.locator('.when b').last()).toHaveText('08:00')
  await expect(p.locator('.handle').first()).toBeEnabled()
  await p.reload()
  await p.locator('.days button').nth(1).click()
  await expect(p.locator('.eventTitle').last()).toContainText('Bánh mì')
  await expect(p.locator('.when b').last()).toHaveText('08:00')
  await button(p, 'Quản lý chuyến đi').click()
  await button(p, 'Chỉnh sửa chuyến đi').click()
  await p.getByRole('combobox', { name: 'Thời gian' }).click()
  await p.getByRole('option', { name: 'Trong ngày' }).click()
  await expect(p.locator('.warning').getByRole('combobox')).toHaveCount(4)
  const selects = await p.locator('.warning').getByRole('combobox').all()
  for (const select of selects) {
    await select.click()
    await p.getByRole('option', { name: /Chuyển đến/ }).click()
  }
  await button(p, 'Lưu thay đổi').click()
  await expect(p.locator('.days button')).toHaveCount(1)
  await expect(p.locator('.activity')).toHaveCount(8)
})
test('JSON, liên kết chỉ xem, thu hồi, dữ liệu chung, đồng bộ lặp', async ({ page: p, browser }) => {
  const id = await sample(p)
  const trip = await (await p.request.get('/api/trips/' + id)).json()
  const stranger = await browser.newPage()
  await stranger.goto(new URL('/', p.url()).href)
  await expect(button(stranger, 'Tạo chuyến đi')).toBeEnabled()
  await expect(stranger.locator('.tripcard')).toContainText(trip.title)
  await stranger.locator('.tripcard').click()
  await expect(stranger.locator('.activity')).toHaveCount(5)
  expect((await stranger.context().cookies()).some((c) => c.name === 'tp_guest')).toBe(false)
  const op = { operationId: crypto.randomUUID(), itemId: trip.groups[0].items[1].id, done: true }
  for (let i = 0; i < 2; i++) {
    const r = await p.request.post('/api/trips/' + id + '/sync', { headers, data: [op] })
    expect((await r.json()).revision).toBe(2)
  }
  await button(p, 'Chia sẻ').click()
  await button(p, 'Bật liên kết chỉ xem').click()
  const url = await p.getByLabel('Liên kết chỉ xem').inputValue()
  const publicPath = '/api/view/' + url.split('/').at(-1)
  const body = await (await p.request.get(publicPath)).text()
  for (const field of ['notes', 'cost', 'expenses', 'budget', 'groups', 'token'])
    expect(body).not.toContain('"' + field + '"')
  await stranger.goto(url)
  await expect(stranger.locator('.activity')).toHaveCount(5)
  await expect(stranger.locator('.insert-activity')).toHaveCount(0)
  await expect(stranger.getByText('Checklist')).toHaveCount(0)
  await button(p, 'Thu hồi liên kết').click()
  await expect(button(p, 'Bật liên kết chỉ xem')).toBeVisible()
  expect((await p.request.get(publicPath)).status()).toBe(404)
  await stranger.close()
  await button(p, 'Đóng').click()
  const download = p.waitForEvent('download')
  await button(p, 'Xuất JSON').click()
  const buffer = await readFile(await (await download).path())
  expect(JSON.parse(buffer.toString()).trip.token).toBeUndefined()
  await p
    .locator('header input[type=file]')
    .setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer })
  await expect(p).not.toHaveURL(new RegExp(id + '$'))
  await expect(p.locator('.activity')).toHaveCount(5)
  await p.locator('.toolbar a').click()
  await expect(p.locator('.tripcard')).toHaveCount(2)
})
async function saveOffline(p: Page) {
  await button(p, 'Lưu ngoại tuyến').click()
  await expect(button(p, 'Đã lưu ngoại tuyến')).toBeEnabled()
}
async function savedTrips(p: Page) {
  return p.evaluate(async () => {
    if (!(await indexedDB.databases()).some((db) => db.name === 'TripPlanner')) return []
    return new Promise<string[]>((resolve, reject) => {
      const open = indexedDB.open('TripPlanner')
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const db = open.result
        const keys = db.transaction('trips').objectStore('trips').getAllKeys()
        keys.onsuccess = () => resolve(keys.result.map(String))
        db.close()
      }
    })
  })
}
test('Danh sách gọn, chỉ tải chi tiết khi mở và chỉ lưu chuyến được chọn', async ({
  page: p,
  context,
}) => {
  const id = await sample(p)
  const uri = '/api/trips/' + id
  await button(p, 'Checklist').click()
  await p.getByLabel('Tiền mặt và thẻ').check()
  await expect(button(p, 'Lưu ngoại tuyến')).toBeEnabled()
  const trip = await (await p.request.get(uri)).json()
  expect(trip.groups[0].items[1].done).toBe(true)
  expect(await savedTrips(p)).toEqual([])
  const calls: string[] = []
  p.on('request', (req) => {
    const path = new URL(req.url()).pathname
    if (req.method() === 'GET' && path.startsWith('/api/trips')) calls.push(path)
  })
  const list = p.waitForResponse('**/api/trips')
  await p.locator('.toolbar a').click()
  const [row] = await (await list).json()
  expect(row).toMatchObject({ id, title: trip.title, people: trip.people })
  for (const field of ['groups', 'days', 'expenses', 'budget', 'token'])
    expect(row).not.toHaveProperty(field)
  const card = p.locator('.tripcard')
  for (const width of [320, 360, 390, 440]) {
    await p.setViewportSize({ width, height: 680 })
    await expect(card).toBeInViewport({ ratio: 1 })
    await expect(card.locator('.trip-people')).toBeVisible()
    await fits(p)
  }
  expect(calls).toEqual(['/api/trips'])
  await card.click()
  await expect(p.locator('.activity')).toHaveCount(5)
  expect(calls).toEqual(['/api/trips', uri])
  await saveOffline(p)
  expect(await savedTrips(p)).toEqual([id])
  await p.locator('.toolbar a').click()
  await expect(card.locator('.saved-mark')).toBeVisible()
  const title = 'Tên mới từ PostgreSQL'
  expect(
    (
      await p.request.patch(uri, { headers, data: { revision: trip.revision, changes: { title } } })
    ).ok(),
  ).toBe(true)
  calls.length = 0
  await card.click()
  await expect(p.locator('main h1')).toHaveText(title)
  expect(calls).toEqual([uri])
  await p.locator('.toolbar a').click()
  await button(p, 'Dùng bản mẫu').click()
  await expect(p.locator('.activity')).toHaveCount(5)
  expect(await savedTrips(p)).toEqual([id])
  await context.setOffline(true)
  await expect(p.getByText(/Chưa có bản ngoại tuyến/)).toBeVisible()
  await p.getByText('Về trang chủ').click()
  await expect(card).toHaveCount(1)
  await expect(card).toContainText(title)
  await card.click()
  await expect(p.locator('main h1')).toHaveText(title)
  await context.setOffline(false)
  await expect(button(p, 'Đã lưu ngoại tuyến')).toBeEnabled()
  p.once('dialog', (dialog) => dialog.accept())
  await button(p, 'Đã lưu ngoại tuyến').click()
  await expect(button(p, 'Lưu ngoại tuyến')).toBeEnabled()
  expect(await savedTrips(p)).toEqual([])
  expect((await p.request.get(uri)).ok()).toBe(true)
})
test('Nâng cấp IndexedDB bỏ bản tự lưu cũ, giữ và đồng bộ lượt tick đang chờ', async ({ page: p }) => {
  const id = await sample(p)
  const trip = await (await p.request.get('/api/trips/' + id)).json()
  const op = {
    operationId: crypto.randomUUID(),
    tripId: id,
    itemId: trip.groups[0].items[1].id,
    done: true,
  }
  await p.evaluate(
    ({ trip, op }) =>
      new Promise<void>((resolve, reject) => {
        // Dexie version 1 maps to IndexedDB version 10.
        const open = indexedDB.open('TripPlanner', 10)
        open.onerror = () => reject(open.error)
        open.onupgradeneeded = () => {
          const db = open.result
          db.createObjectStore('trips', { keyPath: 'id' }).add(trip)
          const ops = db.createObjectStore('ops', { keyPath: 'seq', autoIncrement: true })
          ops.createIndex('tripId', 'tripId')
          ops.createIndex('operationId', 'operationId', { unique: true })
          ops.add(op)
        }
        open.onsuccess = () => {
          open.result.close()
          resolve()
        }
      }),
    { trip, op },
  )
  const sync = p.waitForRequest('**/sync')
  await p.reload()
  expect((await sync).postDataJSON()[0]).toMatchObject(op)
  await expect(button(p, 'Lưu ngoại tuyến')).toBeEnabled()
  expect(await savedTrips(p)).toEqual([])
  expect((await (await p.request.get('/api/trips/' + id)).json()).groups[0].items[1].done).toBe(true)
})
test('PWA mở offline, lưu tick qua reload và đồng bộ trở lại', async ({ page: p, context }) => {
  const id = await sample(p)
  await saveOffline(p)
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  await p.reload()
  await expect(p.getByText(/Ngoại tuyến/)).toBeVisible()
  await expect(p.locator('.activity')).toHaveCount(5)
  await expect(button(p, 'Thêm hoạt động')).toBeDisabled()
  await expect(p.locator('.insert-activity')).toHaveCount(0)
  await button(p, 'Checklist').click()
  await p.getByLabel('Tiền mặt và thẻ').click()
  await expect(p.getByText('1 thay đổi')).toBeVisible()
  await p.reload()
  await button(p, 'Checklist').click()
  await expect(p.getByLabel('Tiền mặt và thẻ')).toBeChecked()
  await context.setOffline(false)
  await expect(p.getByText('1 thay đổi')).toHaveCount(0)
  const r = await (await p.request.get('/api/trips/' + id)).json()
  expect(r.groups[0].items[1].done).toBe(true)
})
test('mất phản hồi sau commit, tự gửi lại cùng ID', async ({ page: p, context }) => {
  const id = await sample(p)
  await saveOffline(p)
  const seen: string[] = []
  await p.route('**/sync', async (route) => {
    seen.push(route.request().postDataJSON()[0].operationId)
    if (seen.length === 1) {
      await route.fetch()
      await route.abort()
    } else await route.continue()
  })
  await button(p, 'Checklist').click()
  await p.getByLabel('Tiền mặt và thẻ').check()
  await expect(p.locator('.toast.fail')).toBeVisible()
  await expect(p.getByText('1 thay đổi')).toBeVisible()
  await context.setOffline(true)
  await expect(p.getByText(/Ngoại tuyến/)).toBeVisible()
  await context.setOffline(false)
  await expect(p.getByText('1 thay đổi')).toHaveCount(0)
  expect(seen.length).toBe(2)
  expect(seen[0]).toBe(seen[1])
  const r = await (await p.request.get('/api/trips/' + id)).json()
  expect(r.revision).toBe(2)
  expect(r.groups[0].items[1].done).toBe(true)
})
test('thao tác với chi phí, checklist, nhân bản, lưu trữ, tìm và xóa', async ({ page: p }) => {
  const id = await sample(p)
  await button(p, 'Chi phí').click()
  await button(p, 'Thêm khoản').click()
  await p.getByLabel('Tên khoản chi').fill('Vé vào cửa')
  await p.getByLabel('Thực tế (₫)').fill('50000')
  await button(p, 'Lưu thay đổi').click()
  await expect(p.getByText('125.000 ₫', { exact: true })).toBeVisible()
  await button(p, 'Checklist').click()
  await button(p, 'Thêm nhóm').click()
  await p.getByLabel('Tên nhóm').fill('Dự phòng')
  await button(p, 'Thêm').click()
  await button(p, 'Thêm mục').last().click()
  await p.getByLabel('Tên mục').fill('Áo mưa')
  await button(p, 'Thêm').click()
  await expect(p.getByLabel('Áo mưa')).toBeVisible()
  await button(p, 'Quản lý chuyến đi').click()
  await button(p, 'Nhân bản').click()
  await expect(p).not.toHaveURL(new RegExp(id + '$'))
  await expect(p.locator('main h1')).toContainText('Bản sao')
  await button(p, 'Quản lý chuyến đi').click()
  await button(p, 'Lưu trữ').click()
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await p.locator('.toolbar a').click()
  await p.getByRole('button', { name: /Đã lưu trữ/ }).click()
  await p.getByLabel('Tìm chuyến đi').fill('bản sao')
  await p.locator('.tripcard').click()
  await button(p, 'Quản lý chuyến đi').click()
  p.once('dialog', (dialog) => dialog.accept())
  await button(p, 'Xóa chuyến đi').click()
  await expect(p.locator('.tripcard')).toHaveCount(1)
  await expect(p.locator('.tripcard')).not.toContainText('Bản sao')
})
test('ảnh tải lên, JSON sai schema, URL Maps, chế độ in và xung đột phiên bản', async ({
  page: p,
  browser,
}) => {
  await p.goto('/')
  await p.locator('header input[type=file]').setInputFiles({
    name: 'sai.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"trip":{}}'),
  })
  await expect(p.locator('.toast.fail')).toContainText('JSON không hợp lệ')
  await button(p, 'Bỏ qua').click()
  await button(p, 'Tạo chuyến đi đến Hội An').click()
  const dialog = p.getByRole('dialog')
  await dialog.locator('input[type=file]').setInputFiles('public/images/dalat.webp')
  await expect(dialog.getByAltText('Ảnh đã tải')).toBeVisible()
  await dialog.getByText('Tạo chuyến đi', { exact: true }).last().click()
  await expect(p.locator('main h1')).toHaveText('Khám phá Hội An')
  await p.reload()
  await expect(p.locator('.banner img')).toHaveAttribute('src', /^data:image/)
  const uri = '/api/trips/' + p.url().split('/').at(-1)
  const old = await (await p.request.get(uri)).json()
  const [row] = await (await p.request.get('/api/trips')).json()
  expect(row.cover).toBe(uri + '/cover?v=' + old.revision)
  const photo = await p.request.get(row.cover)
  expect(photo.ok()).toBe(true)
  expect((await photo.body()).toString('base64')).toBe(old.cover.split(',')[1])
  const stranger = await browser.newPage()
  await stranger.request.get(new URL('/api/trips', p.url()).href)
  expect((await stranger.request.get(new URL(row.cover, p.url()).href)).status()).toBe(200)
  await stranger.close()
  await button(p, 'Thêm hoạt động').click()
  await dialog.getByLabel('Tên hoạt động').fill('Phố cổ Hội An')
  await dialog.getByLabel('Link Google Maps').fill('https://maps.app.goo.gl.example.org/x')
  await button(p, 'Thêm hoạt động').last().click()
  await expect(dialog.locator('.warning')).toBeVisible()
  const short = 'https://maps.app.goo.gl/abc123'
  await dialog.getByLabel('Link Google Maps').fill(short)
  await dialog.getByLabel('Tọa độ').fill('15.88,108.33')
  await dialog.getByLabel('Ghi chú (').fill('Không in dòng này')
  await button(p, 'Thêm hoạt động').last().click()
  await expect(p.getByText('Mở trên Google Maps')).toHaveAttribute('href', short)
  await expect(p.getByText('Chỉ đường', { exact: true })).toHaveAttribute(
    'href',
    /destination=15.88%2C108.33/,
  )
  expect(
    (
      await p.request.patch(uri + '/budget', { data: { revision: old.revision, budget: 30 }, headers })
    ).status(),
  ).toBe(409)
  await p.emulateMedia({ media: 'print' })
  await expect(p.locator('.print')).toBeVisible()
  await expect(p.getByText('Không in dòng này')).toBeHidden()
  expect((await p.pdf({ format: 'A4' })).length).toBeGreaterThan(2000)
})

test('thả Ga sau khách sạn giữ giờ 10:30 trong lúc API chờ và lưu qua reload', async ({ page: p }) => {
  const id = await sample(p)
  const uri = '/api/trips/' + id
  let release!: () => void
  const waiting = new Promise<void>((resolve) => {
    release = resolve
  })
  await p.route(uri + '/activities/move', async (route) => {
    if (route.request().method() === 'PATCH') await waiting
    await route.continue()
  })
  const ga = p.locator('.activity').filter({ hasText: 'Ga Đà Lạt' })
  const hotel = p.locator('.activity').filter({ hasText: 'Khách sạn Dalat Palace' })
  await ga.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const a = await ga.locator('.handle').boundingBox()
  const b = await hotel.locator('.eventTitle').boundingBox()
  const sending = p.waitForRequest(
    (r) => r.url().endsWith(uri + '/activities/move') && r.method() === 'PATCH',
  )
  await p.mouse.move(a!.x + 15, a!.y + 15)
  await p.mouse.down()
  await p.mouse.move(b!.x + 10, b!.y + 10, { steps: 25 })
  await expect(ga).toHaveClass(/drag/)
  await p.mouse.up()
  const verify = async () => {
    await expect(p.locator('.eventTitle').nth(3)).toHaveText('Ga Đà Lạt')
    await expect(ga.locator('.when b')).toHaveText('10:30')
    await expect(ga.locator('.when small')).toHaveText('11:25')
    await expect(ga.locator('.travel')).toContainText('Đến dự kiến 14:45')
    await expect(ga.locator('.alerts')).toContainText('Trễ 255 phút')
    await expect(hotel.locator('.when b')).toHaveText('14:00')
  }
  try {
    const request = await sending
    expect(request.postDataJSON()).toEqual({
      revision: 1,
      activityId: expect.any(String),
      day: expect.any(String),
      index: 3,
    })
    await verify()
    await expect(p.getByText('Đang lưu…')).toBeVisible()
  } finally {
    release()
  }
  await expect(ga.locator('.handle')).toBeEnabled()
  await verify()
  const saved = await (await p.request.get(uri)).json()
  expect(saved.days[0].items[3]).toMatchObject({ name: 'Ga Đà Lạt', start: '10:30' })
  await p.reload()
  await verify()
})
test('360 px · nút chuyển vị trí giữ giờ và hoàn tác thứ tự khi API lỗi', async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 780 })
  const id = await sample(p)
  const uri = '/api/trips/' + id
  let release!: () => void
  const waiting = new Promise<void>((resolve) => {
    release = resolve
  })
  await p.route(
    uri + '/activities/move',
    async (route) => {
      await waiting
      await route.fulfill({ status: 503, json: { error: 'Không lưu được vị trí' } })
    },
    { times: 1 },
  )
  await button(p, 'Tùy chọn hoạt động').nth(2).click()
  await button(p, 'Chuyển xuống').click()
  try {
    await expect(p.locator('.eventTitle').nth(3)).toHaveText('Ga Đà Lạt')
    await expect(p.locator('.when b').nth(3)).toHaveText('10:30')
  } finally {
    release()
  }
  await expect(p.locator('.toast.fail')).toContainText('Không lưu được vị trí')
  await expect(p.locator('.eventTitle').nth(2)).toHaveText('Ga Đà Lạt')
  await expect(p.locator('.when b').nth(2)).toHaveText('10:30')
  await fits(p)
})

test('lịch cũ đã lưu sai giờ có thể sửa riêng giờ ga mà vẫn giữ lịch chợ', async ({ page: p }) => {
  const id = await sample(p)
  const uri = '/api/trips/' + id
  const trip = await (await p.request.get(uri)).json()
  const items = trip.days[0].items
  expect(
    (
      await p.request.patch(uri + '/activities/move', {
        headers,
        data: { revision: trip.revision, activityId: items[2].id, day: trip.days[0].date, index: 3 },
      })
    ).ok(),
  ).toBe(true)
  await p.reload()
  await expect(p.locator('.activity .alerts').filter({ hasText: 'Trễ 255 phút' })).toBeVisible()
  await expect(button(p, 'Dùng giờ đến 09:10')).toHaveCount(0)
  await button(p, 'Dùng giờ đến 14:45').click()
  await expect(p.locator('.when b').nth(3)).toHaveText('14:45')
  await expect(p.locator('.handle').first()).toBeEnabled()
  await p.reload()
  await expect(p.locator('.when b')).toHaveText(['08:00', '09:00', '14:00', '14:45', '18:00'])
  await expect(p.locator('.activity .alerts')).toHaveCount(1)
})

test('shadcn · chọn thời gian bằng bàn phím, đổi múi giờ và lưu', async ({ page: p }) => {
  await p.goto('/')
  await button(p, 'Tạo chuyến đi đến Đà Lạt').click()
  const length = p.getByRole('combobox', { name: 'Thời gian' })
  await length.press('Enter')
  await expect(p.getByRole('option')).toHaveCount(5)
  await expect(p.getByRole('option', { name: 'Trong ngày' })).toBeFocused()
  await p.keyboard.press('ArrowDown')
  await expect(p.getByRole('option', { name: '2 ngày 1 đêm' })).toBeFocused()
  await p.keyboard.press('Enter')
  await expect(length).toHaveText('2 ngày 1 đêm')
  await p.getByRole('combobox', { name: 'Múi giờ' }).click()
  await p.getByPlaceholder('Tìm múi giờ…').fill('Tokyo')
  await p.getByRole('option', { name: 'Asia/Tokyo' }).click()
  await p.getByRole('dialog').getByRole('button', { name: 'Tạo chuyến đi' }).click()
  await expect(p.locator('.days button')).toHaveCount(2)
  await p.reload()
  await expect(p.locator('.details')).toContainText('Asia/Tokyo')
})
test('shadcn · đổi loại, chuyển ngày và chọn hoạt động liên kết', async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 780 })
  await sample(p)
  const choose = async (label: string, option: string | RegExp) => {
    await p.getByRole('combobox', { name: label }).click()
    await p.getByRole('option', { name: option }).click()
  }
  await button(p, 'Tùy chọn hoạt động').nth(2).click()
  await button(p, 'Chỉnh sửa').click()
  await choose('Loại hoạt động', 'Tự do')
  await button(p, 'Lưu thay đổi').click()
  await expect(p.locator('.tag').nth(2)).toHaveText('Tự do')
  await button(p, 'Tùy chọn hoạt động').nth(2).click()
  await choose('Chuyển ngày', /Ngày 2/)
  await expect(p.locator('.eventTitle').last()).toContainText('Ga Đà Lạt')
  await expect(p.locator('.handle').first()).toBeEnabled()
  await button(p, 'Chi phí').click()
  await button(p, 'Thêm khoản').click()
  await choose('Hoạt động liên kết', /Ga Đà Lạt/)
  await choose('Danh mục', 'Di chuyển')
  await p.getByLabel('Thực tế (₫)').fill('50000')
  await button(p, 'Lưu thay đổi').click()
  await expect(p.getByText('Di chuyển · Ga Đà Lạt')).toBeVisible()
  await fits(p)
})

test('360 px · hiệu ứng menu, đổi ngày và tùy chọn giảm chuyển động', async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 780 })
  await p.emulateMedia({ reducedMotion: 'no-preference' })
  await p.goto('/')
  const modal = p.getByRole('dialog')
  await button(p, 'Tạo chuyến đi').click()
  await expect(modal).toHaveCSS('animation-name', 'surface')
  await p.getByRole('combobox', { name: 'Thời gian' }).click()
  await expect(p.getByRole('listbox')).toHaveCSS('animation-name', 'surface')
  await p.keyboard.press('Escape')
  await expect(p.getByRole('listbox')).toHaveCount(0)
  await button(p, 'Hủy').click()
  await expect(modal).toHaveCount(0)
  await button(p, 'Dùng bản mẫu Đà Lạt').click()
  await p.locator('.days button').nth(1).click()
  await expect(p.locator('.day-content')).toHaveCSS('animation-name', 'rise')
  await expect(button(p, 'Thêm hoạt động')).toBeInViewport()
  await fits(p)

  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.locator('.days button').first().click()
  await expect(p.locator('.day-content')).toHaveCSS('animation-name', 'none')
  await button(p, 'Checklist').click()
  expect(await p.locator('.sections .tab-line').evaluate((line) => line.getAnimations().length)).toBe(0)
  await button(p, 'Thêm nhóm').click()
  await expect(modal).toHaveCSS('animation-name', 'none')
  await p.keyboard.press('Escape')
  await expect(modal).toHaveCount(0)
  await button(p, 'Thêm nhóm').click()
  await button(p, 'Đóng').click()
  await expect(modal).toHaveCount(0)
  await fits(p)
})

test('Hai trình duyệt dùng chung chuyến, sửa và xóa không cần cookie, chặn ghi đè bản mới', async ({
  page: p,
  browser,
}) => {
  const id = await sample(p)
  const path = '/api/trips/' + id
  const other = await browser.newPage()
  try {
    await other.goto(new URL('/', p.url()).href)
    await other.locator('.tripcard').click()
    const trip = await (await p.request.get(path)).json()
    await button(other, 'Chi phí').click()
    await other.getByLabel('Ngân sách mới').fill('5900000')
    const response = other.waitForResponse('**/budget')
    await button(other, 'Lưu ngân sách').click()
    const saved = await response
    expect(saved.request().method()).toBe('PATCH')
    expect(saved.request().postDataJSON()).toEqual({ revision: trip.revision, budget: 5900000 })
    expect(await saved.json()).toEqual({ revision: trip.revision + 1, budget: 5900000 })
    expect((await other.context().cookies()).some((c) => c.name === 'tp_guest')).toBeFalsy()
    const stale = await p.request.patch(path + '/archive', {
      headers,
      data: { revision: trip.revision, archived: true },
    })
    expect(stale.status()).toBe(409)
    const next = await (await p.request.get(path)).json()
    expect(next).toEqual({ ...trip, budget: 5900000, revision: trip.revision + 1 })
    await button(other, 'Quản lý chuyến đi').click()
    other.once('dialog', (d) => d.accept())
    await button(other, 'Xóa chuyến đi').click()
    await expect(button(other, 'Dùng bản mẫu Đà Lạt')).toBeVisible()
    expect((await p.request.get(path)).status()).toBe(404)
  } finally {
    await other.close()
  }
})

test('API từng nghiệp vụ từ chối dữ liệu chéo, giữ chi phí khi xóa hoạt động', async ({ page: p }) => {
  const path = '/api/trips/' + (await sample(p))
  const trip = await (await p.request.get(path)).json()
  const { revision, groups, days, expenses } = trip
  const item = groups[0].items[0]
  expect((await p.request.put(path, { headers, data: trip })).status()).toBe(405)
  expect(
    (await p.request.patch(path + '/budget', { headers, data: { revision, budget: 0, days } })).status(),
  ).toBe(400)
  const change = await p.request.patch(path + '/checklist/items/' + item.id, {
    headers,
    data: { revision, done: false },
  })
  expect(Object.keys(await change.json()).sort()).toEqual(['groups', 'revision'])
  const remove = await p.request.delete(path + '/activities/' + days[0].items[0].id, {
    headers,
    data: { revision: revision + 1 },
  })
  const result = await remove.json()
  expect(result.expenses[0]).toEqual({ ...expenses[0], activityId: null })
  expect(result.days[0].items).toEqual(days[0].items.slice(1))
  const after = await (await p.request.get(path)).json()
  expect(after.groups[0].items[0].done).toBe(false)
  expect(after.expenses).toEqual(result.expenses)
  expect(after.days).toEqual(result.days)
})
