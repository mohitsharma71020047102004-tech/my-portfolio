#the smart security gate program
print("===welcome to the societygate===")
#1.ask the user for their age 
age_input = input ("please enter your age ")
age=int(age_input)
if age >= 18:
    print("access granted")
elif age >=13:
    print("access denied for minors")
else:
    print("access denied for children")