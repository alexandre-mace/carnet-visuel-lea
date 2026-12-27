"use client"

import { useRef, type FormEvent } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { addPhoto } from "@/app/admin/actions"
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/image-upload"
import { FormSubmitButton } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"

const schema = z.object({
  file: z
    .instanceof(File, { message: "Fichier requis" })
    .refine((f) => f.size <= MAX_IMAGE_BYTES, "Fichier trop lourd (max 2 MB)")
    .refine((f) => ACCEPTED_IMAGE_TYPES.some((type) => type === f.type), "Format non supporté (JPEG, PNG ou WebP)"),
  alt: z.string().min(1, "Titre requis"),
  location: z.string().optional(),
  camera: z.string().optional(),
  lens: z.string().optional(),
  focalLength: z.string().optional(),
  aperture: z.string().optional(),
  shutter: z.string().optional(),
  iso: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

export function AdminAddPhotoForm() {
  const formRef = useRef<HTMLFormElement | null>(null)
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      alt: "",
      location: "",
      camera: "",
      lens: "",
      focalLength: "",
      aperture: "",
      shutter: "",
      iso: "",
    },
    mode: "onChange",
  })

  const submit = (event: FormEvent<HTMLFormElement>) => form.handleSubmit(async () => {
    try {
      await addPhoto(new FormData(formRef.current!))
      form.reset()
      formRef.current?.reset()
    } catch {
      form.setError("root", { message: "Échec de l'enregistrement. Recharge la page et réessaie." })
    }
  })(event)

  return (
    <Form {...form}>
      <form
        ref={formRef}
        method="post"
        onSubmit={submit}
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <FormField
          control={form.control}
          name="file"
          render={({ field }) => (
            <FormItem className="sm:col-span-2">
              <FormLabel>Fichier image</FormLabel>
              <FormControl>
                <Input
                  name={field.name}
                  type="file"
                  accept={ACCEPTED_IMAGE_TYPES.join(",")}
                  onChange={(e) => field.onChange(e.target.files?.[0] ?? null)}
                />
              </FormControl>
              <div className="mt-1 text-[11px] text-white/60">JPEG, PNG ou WebP, taille max: 2 MB</div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="alt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Titre / alt</FormLabel>
              <FormControl>
                <Input placeholder="Titre/alt" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField control={form.control} name="location" render={({ field }) => (
          <FormItem>
            <FormLabel>Lieu</FormLabel>
            <FormControl>
              <Input placeholder="Lieu" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="camera" render={({ field }) => (
          <FormItem>
            <FormLabel>Appareil</FormLabel>
            <FormControl>
              <Input placeholder="Appareil" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="lens" render={({ field }) => (
          <FormItem>
            <FormLabel>Objectif</FormLabel>
            <FormControl>
              <Input placeholder="Objectif" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="focalLength" render={({ field }) => (
          <FormItem>
            <FormLabel>Focale</FormLabel>
            <FormControl>
              <Input placeholder="Focale (ex: 35mm)" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="aperture" render={({ field }) => (
          <FormItem>
            <FormLabel>Ouverture</FormLabel>
            <FormControl>
              <Input placeholder="Ouverture (ex: f/2)" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="shutter" render={({ field }) => (
          <FormItem>
            <FormLabel>Vitesse</FormLabel>
            <FormControl>
              <Input placeholder="Vitesse (ex: 1/125s)" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="iso" render={({ field }) => (
          <FormItem>
            <FormLabel>ISO</FormLabel>
            <FormControl>
              <Input placeholder="ISO (ex: 400)" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />

        <div className="sm:col-span-2">
          <FormSubmitButton isLoading={form.formState.isSubmitting}>Ajouter</FormSubmitButton>
          {form.formState.errors.root && (
            <div className="mt-2 text-xs text-red-400" role="alert">{form.formState.errors.root.message}</div>
          )}
        </div>
      </form>
    </Form>
  )
}
