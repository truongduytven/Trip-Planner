'use client'
import { useId, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from './ui/command'
import { zone } from '@/lib/trip'

type Choice = { value: string; label: string }

export function SelectField({
  label,
  value,
  options,
  onChange,
  disabled,
  placeholder,
  required,
}: {
  label: string
  value: string
  options: readonly (Choice | string)[]
  onChange: (value: string) => void
  disabled?: boolean
  placeholder?: string
  required?: boolean
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <Select value={value} onValueChange={onChange} disabled={disabled} required={required}>
        <SelectTrigger id={id} aria-label={label} className="field-trigger">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent align="start" collisionPadding={10}>
          {options.map((option) => {
            const choice = typeof option === 'string' ? { value: option, label: option } : option
            return (
              <SelectItem key={choice.value} value={choice.value} title={choice.label}>
                {choice.label}
              </SelectItem>
            )
          })}
        </SelectContent>
      </Select>
    </div>
  )
}

function searchKey(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[\s_]+/g, '')
}

function zoneList(current: string, search: string) {
  const values = new Set([current, zone, 'UTC', ...Intl.supportedValuesOf('timeZone')])
  const typed = search.trim()
  if (typed) {
    try {
      new Intl.DateTimeFormat('vi', { timeZone: typed })
      if (![...values].some((v) => v.toLowerCase() === typed.toLowerCase())) values.add(typed)
    } catch {
      /* Partial names are handled by Command's search. */
    }
  }
  return [...values]
}

export function TimezoneField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  return (
    <div>
      <label htmlFor={id}>Múi giờ</label>
      <Popover
        modal
        open={open}
        onOpenChange={(v) => {
          setOpen(v)
          setSearch('')
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className="field-trigger"
            role="combobox"
            id={id}
            aria-expanded={open}
            aria-controls={open ? id + '-menu' : undefined}
            aria-label="Múi giờ"
            title={value}
          >
            <span className="truncate">{value}</span>
            <ChevronDown />
          </button>
        </PopoverTrigger>
        <PopoverContent
          id={id + '-menu'}
          align="start"
          collisionPadding={10}
          aria-label="Chọn múi giờ"
          className="p-0"
        >
          <Command
            loop
            label="Tìm múi giờ"
            filter={(name, query) => (searchKey(name).includes(searchKey(query)) ? 1 : 0)}
          >
            <CommandInput value={search} onValueChange={setSearch} placeholder="Tìm múi giờ…" />
            <CommandList>
              <CommandEmpty>Không tìm thấy múi giờ</CommandEmpty>
              {open &&
                zoneList(value, search).map((t) => (
                  <CommandItem
                    key={t}
                    value={t}
                    onSelect={() => {
                      onChange(t)
                      setOpen(false)
                      setSearch('')
                    }}
                  >
                    <span className="truncate">{t}</span>
                    {value === t && <Check className="ml-auto" />}
                  </CommandItem>
                ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}
