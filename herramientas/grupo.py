import sys; sys.path.insert(0,"/tmp"); import v4a
sal=["*** Begin Patch"]
for f in sys.argv[1:]: sal+=v4a.parche(f)[0]
sal.append("*** End Patch"); print("\n".join(sal))
