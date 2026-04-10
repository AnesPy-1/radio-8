from django import forms

from .models import Comment


class CommentForm(forms.ModelForm):
    class Meta:
        model = Comment
        fields = ["name", "body"]
        labels = {
            "name": "نام و نام خانوادگی",
            "body": "متن دیدگاه",
        }
        widgets = {
            "name": forms.TextInput(
                attrs={
                    "placeholder": "نام و نام خانوادگی شما",
                    "class": "field__input",
                    "autocomplete": "name",
                    "required": True,
                }
            ),
            "body": forms.Textarea(
                attrs={
                    "rows": 4,
                    "placeholder": "نظر یا بازخورد شما",
                    "class": "field__textarea",
                    "required": True,
                }
            ),
        }
