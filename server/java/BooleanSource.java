import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.tools.*;
import javax.lang.model.type.TypeKind;
import com.sun.source.tree.*;
import com.sun.source.util.*;

// Parse only: learner code is never compiled to bytecode or executed locally.
class BooleanSource {
  public static void main(String[] args) throws Exception {
    String body = new String(System.in.readAllBytes(), StandardCharsets.UTF_8);
    String prefix = "class Main { static void main(String[] args) throws Exception {\n";
    String code = prefix + body + "\n} }";
    JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
    if (compiler == null) throw new IllegalStateException("JDK compiler is unavailable");
    var diagnostics = new DiagnosticCollector<JavaFileObject>();
    JavaFileObject file = new SimpleJavaFileObject(URI.create("string:///Main.java"), JavaFileObject.Kind.SOURCE) {
      public CharSequence getCharContent(boolean ignore) { return code; }
    };
    try (var manager = compiler.getStandardFileManager(diagnostics, null, StandardCharsets.UTF_8)) {
      var task = (JavacTask) compiler.getTask(null, manager, diagnostics, List.of("-proc:none"), null, List.of(file));
      CompilationUnitTree unit = task.parse().iterator().next();
      if (diagnostics.getDiagnostics().stream().anyMatch(d -> d.getKind() == Diagnostic.Kind.ERROR)) { System.out.println("SYNTAX"); return; }
      task.analyze();
      if (diagnostics.getDiagnostics().stream().anyMatch(d -> d.getKind() == Diagnostic.Kind.ERROR)) { System.out.println("SYNTAX"); return; }
      var trees = Trees.instance(task);
      Set<String> supported = Set.of("hasWeapon", "isAlive", "isSitting");
      BlockTree mainBody = null;
      Set<Tree> direct = Collections.newSetFromMap(new IdentityHashMap<>());
      for (Tree tree : unit.getTypeDecls()) if (tree instanceof ClassTree cls) for (Tree member : cls.getMembers())
        if (member instanceof MethodTree method && method.getName().contentEquals("main")) { mainBody = method.getBody(); direct.addAll(mainBody.getStatements()); }
      List<String> output = new ArrayList<>();
      boolean[] unsupported = {false};
      new TreeScanner<Void, Void>() {
        public Void visitVariable(VariableTree tree, Void unused) {
          if (supported.contains(tree.getName().toString())) {
            String type = !direct.contains(tree) ? "SCOPED" : trees.getTypeMirror(trees.getPath(unit, tree)).getKind() == TypeKind.BOOLEAN ? "boolean" : "OTHER";
            long line = unit.getLineMap().getLineNumber(trees.getSourcePositions().getStartPosition(unit, tree)) - 1;
            output.add(tree.getName() + "\t" + type + "\t" + line);
          }
          return super.visitVariable(tree, unused);
        }
        public Void visitIdentifier(IdentifierTree tree, Void unused) { if (tree.getName().toString().startsWith("__")) unsupported[0] = true; return super.visitIdentifier(tree, unused); }
        public Void visitMethodInvocation(MethodInvocationTree tree, Void unused) {
          String name = tree.getMethodSelect().toString();
          if (!Set.of("System.out.println", "System.out.print").contains(name)) unsupported[0] = true;
          return super.visitMethodInvocation(tree, unused);
        }
        public Void visitNewClass(NewClassTree tree, Void unused) { if (!Set.of("RuntimeException", "ArithmeticException", "IllegalStateException").contains(tree.getIdentifier().toString())) unsupported[0] = true; return super.visitNewClass(tree, unused); }
        public Void visitClass(ClassTree tree, Void unused) { if (!tree.getSimpleName().contentEquals("Main")) unsupported[0] = true; return super.visitClass(tree, unused); }
      }.scan(mainBody, null);
      if (unsupported[0]) { System.out.println("UNSUPPORTED"); return; }
      System.out.println("OK");
      output.forEach(System.out::println);
    }
  }
}
