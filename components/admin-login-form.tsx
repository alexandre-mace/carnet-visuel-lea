"use client"

import { useRef, type FormEvent } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { login } from "@/app/admin/actions"
import { FormSubmitButton } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { useRouter } from "next/navigation"

const schema = z.object({
  password: z.string().min(1, "Mot de passe requis"),
})

type FormValues = z.infer<typeof schema>

export function AdminLoginForm() {
  const formRef = useRef<HTMLFormElement | null>(null)
  const router = useRouter()

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: "" },
    mode: "onChange",
  })

  const submit = (event: FormEvent<HTMLFormElement>) => form.handleSubmit(async () => {
    try {
      const { error } = await login(new FormData(formRef.current!))
      if (error) form.setError("root", { message: error })
      else router.refresh()
    } catch {
      form.setError("root", { message: "Connexion impossible, réessaie dans une minute." })
    }
  })(event)

  return (
    <Form {...form}>
      <form
        ref={formRef}
        // Envoyé avant l'hydratation, un formulaire GET mettrait le mot de passe dans l'URL.
        method="post"
        onSubmit={submit}
        className="w-full max-w-sm space-y-6"
      >
        <div className="space-y-1.5">
          <h1 className="text-lg font-medium">Admin – Connexion</h1>
          <p className="text-white/60 text-sm">Entrez le mot de passe admin.</p>
        </div>

        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem className="gap-y-2">
              <FormLabel>Mot de passe</FormLabel>
              <FormControl>
                <Input type="password" placeholder="Mot de passe" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-2">
          <FormSubmitButton className="w-full" isLoading={form.formState.isSubmitting}>Se connecter</FormSubmitButton>
          {form.formState.errors.root && (
            <div className="text-xs text-red-400" role="alert">{form.formState.errors.root.message}</div>
          )}
        </div>
      </form>
    </Form>
  )
}
